#!/usr/bin/env node
// Shops in house fronts (public/cities/<city>/shops.json; src/copenhagen/shops.js draws them): where a real shop
// is, under a made-up name. Daniel, 25 Dec 2026, at Nørreport: "also the shops there, like in real life...
// mcdonalds, 365. Just change the names. And we can have people going inside, eating, doing groceries".
//
// Which shop is in which house front is looked up (street views and the map's labels; docs/places/<place>.md) and
// written here as two points along the front. The wall itself is the game's: the points are set on the named
// house's outline, and `out` is worked out from it. Names and colours are made up: no real shop's name, sign or
// colours.
//
//   node scripts/shops.mjs copenhagen            # dry run
//   node scripts/shops.mjs copenhagen --write
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';

// kind: grocer (stands of fruit outside under an awning), tea (a small counter shop with two tables), burger (tables
// outside and seen inside), gadgets (tables of devices seen inside), juice (a counter; a bench outside), cafe (an
// awning over each bay, tables outside), market (a supermarket: shelves seen inside, baskets by the door). door: where
// along the front the door is (0 to 1). windows: a front of windows only, with no doorway (a corner shop's side whose door is in the cut corner).
export const SHOPS=[
 {place:'Nørreport',name:'BOBLE TE',kind:'tea',real:'a bubble tea shop beside the gate of no. 80',house:'osm-relation-11231696',from:[-259.9,-327.3],to:[-257.3,-330.4],door:.72,seen:'street view, Sep 2024'},
 // The green supermarket Daniel asked for ("theres a supermarket there in reality, please add. Green like 365 discount", 26 Dec 2026) is this shop, beside
 // the bubble tea shop on its north-east side (street views of Sep 2024, looked at again on 26 Dec): it stood here as HVERDAG with an orange band, and for
 // one ship a second, green one stood on the wall south-west of the tea shop, where in reality the gate of no. 80 and the stone house no. 76 are (no shop).
 {place:'Nørreport',name:'ALLE DAGE',kind:'grocer',band:'#3a9a48',ink:'#ffffff',real:'a discount supermarket with a green front in no. 80, north-east of the bubble tea shop: a green sign on a bracket, green panels by the door, fruit stands along the front under an awning, open 7 to 22',house:'osm-relation-11231696',from:[-257.3,-330.4],to:[-249.7,-339.4],door:.28,seen:'street views, Sep 2024 (from before the tea shop, looking at it and along the front)'},
 {place:'Nørreport',name:'BØFHUSET',kind:'burger',real:'a burger chain in the next house, its sign on a bracket',house:'osm-relation-11231696',from:[-248.8,-340.4],to:[-241.8,-348.8],door:.5,seen:'street view, Sep 2024 (the sign); the map\'s label'},
 {place:'Nørreport',name:'SKÆRM & LYD',kind:'gadgets',real:'a computer and phone shop in the red-brick corner house, Frederiksborggade 11: a tall shop window, a door with steps',house:'osm-relation-11231696',from:[-225.8,-362.7],to:[-218.4,-356.7],door:.72,seen:'street view, Aug 2024'},
 {place:'Nørreport',name:'SAFT & KRAFT',kind:'juice',real:'a juice bar with a pink patterned front, Frederiksborggade 9',house:'osm-relation-11231696',from:[-217.8,-356.3],to:[-211.6,-351.2],door:.5,seen:'street view, Aug 2024; the map\'s label'},
 {place:'Nørreport',name:'VOLDENS KAFFE',kind:'cafe',real:'a café in the corner house across Frederiksborggade, a pale awning over each arched window',house:'osm-way-47119800',from:[-214.8,-372.7],to:[-200.3,-361.0],door:.5,seen:'street view, Aug 2024'},
 // The square's south-east side, each front looked up on 26 Dec 2026 (Daniel: "told you to add shops in norreport. But also please make it similar to
 // reality, like theer;'s not a bike shop but a restaurant, a kebab place, a souvenir shop, a fotex, etc"). Street views of Sep 2024, one or two a house,
 // 5 to 6 m before the front; places along a front from where a shop stands in the view and from the house's ends, good to a metre or two. Not found on
 // this side: a souvenir shop, a Føtex (the supermarket in no. 94 is a discount chain's). Not built: the carriage gates, the house doors, the empty shop in no. 104.
 {place:'Nørreport',name:'SKÆRM & LYD',second:true,kind:'gadgets',real:'the computer shop\'s front on Nørre Voldgade (no. 82): four tall shop windows in the red brick, its name in pale letters on the wall',house:'osm-relation-11231696',from:[-240.6,-350.2],to:[-230.4,-362.2],door:.5,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'VOLDENS KAFFE',second:true,kind:'cafe',awning:'#2f5a3c',real:'the corner café\'s front on Nørre Voldgade: green awnings, wicker chairs at small tables, a poster of its party rooms in one window',house:'osm-way-47119800',from:[-215.6,-379.2],to:[-206.5,-390.3],door:.5,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'FAD & GAFFEL',kind:'burger',band:'#2a2422',ink:'#d9584a',real:'a restaurant in the red-brick house no. 92: a front of dark marble, red script letters, the door in the middle, tables outside (its windows covered with patterned film in Sep 2024)',house:'osm-way-47119796',from:[-203.4,-394.0],to:[-199.0,-399.4],door:.5,seen:'street views, Sep 2024'},
 {place:'Nørreport',name:'SPYD & DEJ',kind:'tea',band:'#b3261e',ink:'#fff4dc',real:'a pizza and kebab bar: red and green signs, an open counter to the street, an ice-cream poster, a board on the pavement',house:'osm-way-47119796',from:[-198.8,-399.6],to:[-195.8,-403.3],door:.5,seen:'street views, Sep 2024'},
 {place:'Nørreport',name:'MØNT & SEDDEL',kind:'gadgets',band:'#e8c21a',ink:'#1d1a14',real:'a money exchange: a long yellow fascia with dark letters, a door and wide windows with posters',house:'osm-way-47119796',from:[-195.7,-403.4],to:[-190.3,-409.9],door:.3,seen:'street views, Sep 2024'},
 {place:'Nørreport',name:'GULD & STEN',kind:'gadgets',band:'#7a1f26',ink:'#f3e6c8',awning:'#7a1f26',real:'a jeweller: a dark red awning with pale letters, show windows either side of the door',house:'osm-way-47119796',from:[-190.2,-410.1],to:[-187.4,-413.5],door:.5,seen:'street views, Sep 2024'},
 {place:'Nørreport',name:'BRØD & KAGE',kind:'cafe',band:'#f1eee6',ink:'#2b2b2b',real:'a family bakery at the north-east end of no. 92, past the house door: a white sign, bread in the window, planters and café chairs outside',house:'osm-way-47119796',from:[-186.4,-414.7],to:[-184.0,-417.6],door:.6,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'KURVEN',branch:true /* another shop of the chain that has one in the covered walk across the street: the same made-up name */,kind:'grocer',band:'#22262b',ink:'#f2c230',awning:'#3f8f58',real:'a discount supermarket in the grey office house no. 94: yellow letters on a dark band, "7-23" on the glass, fruit stands under green awnings by the door, wide windows with leaf pictures',house:'osm-way-1272169176',from:[-182.4,-419.5],to:[-173.2,-430.5],door:.53,seen:'street views, Sep 2024'},
 {place:'Nørreport',name:'KLIK FOTO',kind:'gadgets',band:'#2b2d30',ink:'#f4f1e6',real:'a passport photo shop, narrow: an open door, an upright sign beside it, white letters on the dark band (some 2 m of front; 3 m here, the least a front takes)',house:'osm-way-1272169176',from:[-173.0,-430.6],to:[-171.0,-433.1],door:.3,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'VOLDBAREN',kind:'cafe',band:'#26282c',ink:'#e9e2cf',awning:'#2b2d31',real:'a café and cocktail bar in the ochre house no. 102: a dark awning with pale letters along the whole front, some thirty bistro chairs at round tables, planter boxes at the terrace\'s end',house:'osm-way-47119795',from:[-167.3,-437.4],to:[-162.8,-442.8],door:.5,seen:'street view, Sep 2024'},
 // What stands between the shops and is none (kind gate, door; plate: the house's number): "in norreport avoid blank bases" (Daniel, 25 Dec 2026). The
 // wall south-west of the tea shop is the gate of no. 80 and the stone house no. 76 with its door, not a shop front.
 {place:'Nørreport',name:'Port 80',kind:'gate',plate:'80',real:'the steel-barred gate of no. 80 beside the bubble tea shop, the number in large figures over it',house:'osm-relation-11231696',from:[-262.0,-324.8],to:[-260.0,-327.2],door:.5,seen:'street views, Sep 2024'},
 {place:'Nørreport',name:'Dør 76',kind:'door',plate:'76',real:'the door of no. 76, a grey rusticated stone house with no shop: a round-arched doorway, a timber door with small panes over it',house:'osm-relation-11231696',from:[-265.4,-320.9],to:[-262.8,-323.9],door:.5,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'Port 92',kind:'gate',real:'the carriage gate at the south-west end of no. 92: a round arch with an iron grille',house:'osm-way-47119796',from:[-205.7,-391.3],to:[-203.7,-393.7],door:.5,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'Port 96',kind:'gate',plate:'96',real:'the steel-barred gate of no. 96, north-east of the photo shop and the house door',house:'osm-way-1272169176',from:[-170.6,-433.5],to:[-168.1,-436.4],door:.5,seen:'street view, Sep 2024'},
 // the north-west side of Nørre Voldgade and Frederiksborggade's north-east side (Daniel, 25 Dec: "also build the stores from accross the street... we need
 // the whole area mapped"). band/ink: the shop's own colours where its kind's would repeat a neighbour's. Places along the fronts set by eye from one view each.
 {place:'Nørreport',name:'KANDEN',kind:'coffee',real:'a coffee bar at the Vendersgade corner: a round-arched door, gold letters on dark',house:'osm-relation-1328235',from:[-350.18,-317.56],to:[-353.88,-312.56],door:.3,seen:'street views, Sep and Oct 2024'},
 {place:'Nørreport',name:'SMÅT & GODT',kind:'market',band:'#1e4f8a',ink:'#f4f1e6',real:'a small shop with blue banners beside the coffee bar',house:'osm-relation-1328235',from:[-355.07,-310.95],to:[-359.25,-305.3],door:.5,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'HJØRNEKØB',kind:'market',band:'#2f6b3a',ink:'#f4f1e6',real:'a shop with green signs in the red-brick corner house at Vendersgade',house:'osm-relation-165391',from:[-330.69,-339.31],to:[-325.63,-344.83],door:.5,seen:'street view, Oct 2024'},
 {place:'Nørreport',name:'PORTENS CYKLER',kind:'gadgets',band:'#23262a',ink:'#f1c232',real:'a bicycle shop, its bicycles in a row on the pavement',house:'osm-relation-165391',from:[-324.28,-346.31],to:[-316.85,-354.41],door:.5,seen:'street view, Oct 2024'},
 {place:'Nørreport',name:'PORTBAGEREN',kind:'cafe',band:'#6b4a2f',ink:'#f6ecd6',real:'a bakery café at the Frederiksborggade corner of the office building, glass fronts, a pale awning',house:'osm-relation-165391',from:[-283.57,-391.15],to:[-289.6,-384.4],door:.5,seen:'street views, Sep 2024 and Apr 2025'},
 {place:'Nørreport',name:'HUD & HELSE',kind:'market',band:'#1d2733',ink:'#f4f1e6',real:'a chemist\'s chain in the grey corner house (a hotel above), a dark front with striped awnings',house:'osm-relation-13732243',from:[-261.42,-414.93],to:[-254.58,-422.23],door:.5,seen:'street views, Apr 2025 and May 2026'},
 // a clothes shop with racks outside stands between the chemist and the money exchange (street view, May 2026): the 3D model has no single wall along that stretch, so it is not set yet
 {place:'Nørreport',name:'VEKSEL',kind:'tea',band:'#d9661f',ink:'#fff7e8',real:'a money exchange with orange signs in the red-brick house',house:'osm-relation-13732243',from:[-247.39,-429.9],to:[-242.26,-435.37],door:.5,seen:'street view, May 2026'},
 {place:'Nørreport',name:'HUD & HELSE',second:true /* the corner shop's other front: one shop, one name */,kind:'market',band:'#1d2733',ink:'#f4f1e6',awning:'#2f5fa8',real:'the chemist\'s front on Frederiksborggade, from the corner to the door of no. 18, under a long blue awning',house:'osm-relation-13732243',from:[-265.31,-414.44],to:[-273.2,-419.91],door:.35,seen:'street view, Oct 2018 (Daniel\'s screenshot, 25 Dec 2026)'},
 {place:'Nørreport',name:'KRUMME',kind:'coffee',band:'#2b2d30',ink:'#efe9da',real:'a small coffee, cake, juice and sandwich bar in the grey corner house: a dark band of words over glass in white frames, beside the old road stone',house:'osm-relation-13732243',from:[-274.84,-421.05],to:[-279.77,-424.47],door:.72,seen:'street view, Oct 2018 (Daniel\'s screenshot, 25 Dec 2026)'},
 {place:'Nørreport',name:'STUEN',kind:'gadgets',band:'#5a3b2a',ink:'#f3e6c8',real:'an interior shop behind arched windows, Frederiksborggade\'s north-east side',house:'osm-relation-13732243',from:[-280.24,-424.83],to:[-286.82,-429.39],door:.5,seen:'street view, Oct 2018'},
 {place:'Nørreport',name:'STRIBEN',kind:'cafe',band:'#2f5a3c',ink:'#f3e6c8',real:'a café with green striped awnings and tables outside',house:'osm-relation-13732243',from:[-290.11,-431.67],to:[-299.99,-438.51],door:.5,seen:'street view, Oct 2018'},
 {place:'Nørreport',name:'KLARSYN',kind:'gadgets',band:'#e9e7e1',ink:'#1d2733',real:'an optician',house:'osm-relation-13732243',from:[-307.4,-443.64],to:[-313.98,-448.2],door:.5,seen:'street view, Aug 2024 (its sign across the street)'},
 {place:'Nørrebrogade',name:'ALLE DAGE',branch:true /* the chain that has a shop at Nørreport: the same made-up name */,kind:'grocer',band:'#3a9a48',ink:'#ffffff',real:'a discount supermarket in the one-storey house at no. 7: green glass panels along the whole front under a dark band with a green sign, the door in the middle (the robot helper\'s picture of 27 Dec 2026: a cream house with arched windows)',house:'osm-way-146419903',from:[-913.4,-860.1],to:[-925.3,-867.3],door:.5,seen:'street view, Sep 2024'},
 // By the Round Tower (Daniel, 28 Dec 2026: "in there there's a library, not a bike shop"; "in here there's a student bar, not nothing")
 {place:'Rundetårn',name:'TÅRNETS BØGER',kind:'books',real:'a large bookshop in the pale green corner house opposite the tower, along its whole front on the street: books in the windows of a dark ground floor, tables of books on the pavement',house:'osm-relation-163335',from:[-5.66,-131.26],to:[18.43,-117.88] /* the whole Købmagergade front: with half of it, the house's guessed bays beside it kept their sign CYKLER */,door:.5,seen:'a visitor\'s panorama from the church square, Oct 2016; street view from Store Kannikestræde, Jul 2022'},
 {place:'Rundetårn',name:'LÆSEFERIEN',kind:'bar',awning:'#2b2d31',real:'the students\' house on the square beside the tower: a café and bar in a pale rendered house, a dark awning over the door, benches with dark cushions and planters outside',house:'osm-way-45902034',from:[-23,-183.2],to:[-35.2,-174.5],door:.4,seen:'a visitor\'s panorama from the square, Oct 2023; street view at Købmagergade 52, Jun 2016'},
 // Højbro Plads (Daniel, 28 Dec 2026: "in there there's not a frisor, but a 7eleven"; of the first try, its door in the side wall and the cut corner
 // blank: "that bricked off corner should be the entrance to the store. I told you to check maps. Make it 1:1"). The door is in the cut corner, wide,
 // its two wooden leaves folded back; one window of the shop on the square's side, three on Fortunstræde; next on the square, souvenir shops.
 {place:'Højbro Plads',name:'KVIKKØB',branch:true /* the convenience chain: the made-up name its shop in Frederiksborggade's covered walk has */,kind:'market',real:'a convenience shop of a chain in the corner house at the square\'s south-east end: its door in the cut corner, two wooden leaves folded back, a striped band over it, boards with offers either side',house:'osm-way-132681350',from:[277.2,237.3],to:[274.1,234.9],door:.5,seen:'street view at 20 Fortunstræde, Sep 2024'},
 {place:'Højbro Plads',name:'KVIKKØB',second:true /* the corner shop's window on the square */,windows:true,kind:'market',real:'the convenience shop\'s one window on the square, filled with posters',house:'osm-way-132681350',from:[274.0,234.3],to:[273.45,230.9],door:.5,seen:'street view at 20 Fortunstræde, Sep 2024'},
 {place:'Højbro Plads',name:'KVIKKØB',second:true /* and its windows on Fortunstræde */,windows:true,kind:'market',real:'the convenience shop\'s three tall windows along Fortunstræde, posters in each, its sign on a bracket',house:'osm-way-132681350',from:[278.17,237.07],to:[286.0,235.25],door:.5,seen:'street view at 20 Fortunstræde, Sep 2024'},
 {place:'Højbro Plads',name:'DANSKE MINDER',kind:'gadgets',band:'#9c1f2b',ink:'#ffffff',real:'souvenir shops in the corner house\'s front on the square, next to the convenience shop: racks of postcards and flags outside, a round red sign with a white cross on a bracket',house:'osm-way-132681350',from:[273.4,230.6],to:[272.3,223.9],door:.5,seen:'street view at 20 Fortunstræde, Sep 2024'},
];
// A covered walk under a building's front (an arcade): the ground storey stands back behind columns. from/to along the
// named house's outline; depth and height of the walk; its shops are given by their stretch along it (span, metres
// from `from`) and stand on the wall set back.
export const ARCADES=[
 {place:'Nørreport',name:'Frederiksborggade 15',house:'osm-relation-165391',from:[-335.6,-433.1],to:[-295.4,-404.9],depth:3.4,h:3.9,every:5.4,open:true /* both ends: "the back of the passageway is empty in real life, so you could walk out" (Daniel, 25 Dec 2026) */,real:'a covered walk along the whole front of a modern office building, open at both ends: square stone-clad columns, round lamps in the ceiling, shops in glass set back',seen:'street view, Aug 2024 (from inside the walk, and from the square at its south-east end) and Oct 2018',
  shops:[{name:'KVIKKØB',kind:'market',real:'a convenience shop, fridges seen through the glass',span:[3,15],door:.5},{name:'BØNNE',kind:'coffee',real:'a coffee chain\'s shop: glass from floor to ceiling, guests at tables inside, tables in the walk',span:[17,31],door:.3},{name:'KURVEN',kind:'market',band:'#e0b21e',ink:'#221f19',real:'a discount supermarket (street view of Oct 2018; the map\'s label for this block)',span:[33,49.6],door:.5}]},
 // Regensen, the students' college opposite the Round Tower ("in front of the roundtower in that building there's a passage", Daniel, 27 Dec 2026):
 // its whole front on Købmagergade stands on round brick arches over the pavement, from Krystalgade to Store Kannikestræde. look 'brick': piers
 // and arches in the house's own brick on granite feet, a white ceiling, no shops and no lamps. `wall` is read off the model's part.
 // model: the line of the model's own wall, where the mapped outline is not parallel to it (here the model's wall turns from 0.18 m to 0.90 m
 // behind the outline over 39 m, and a front snapped to the outline found 13 m of wall). Both ends are walls: the house's side walls leave
 // its corners at a slant (57 and 73 degrees to the front), which the cut for an open end does not take; the two arches on Krystalgade and the
 // one on Store Kannikestræde are not built.
 {place:'Rundetårn',name:'Regensen on Købmagergade',house:'osm-relation-240545',from:[-47.7,-153.2],to:[-12.7,-135.8],model:[[-47.78,-153.03],[-13.9,-135.41]],depth:3.2,h:4.6 /* the arches are tall: their crowns stand well over the passers' heads, level with the tower porch's arch (panorama of Oct 2023); at 3.8 they were squat and the walk read as bricked up */,every:4.35,look:'brick',real:'a covered walk under the whole Købmagergade front of a red-brick college: nine round arches of brick on piers with granite feet, white plastered vaults, the back wall of red brick on a grey plinth, a floor of yellow brick; open to both side streets',seen:'a visitor\'s panorama between the tower\'s door and the arches, Oct 2023',shops:[]},
];
// Not here: the discount supermarket's own front on Nørre Voldgade (no. 15). Its house stood behind scaffolding and a hoarding
// in the street view of Oct 2024, so its front has not been seen.
// The way a front given by the model's own wall line looks: square to that line, to the side the mapped front looks.
export function modelOut([p,q],out){const l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=[-(q[1]-p[1])/l,(q[0]-p[0])/l],s=n[0]*out[0]+n[1]*out[1]<0?-1:1;return [+(n[0]*s).toFixed(3),+(n[1]*s).toFixed(3)];}
export const SNAP=1.2; // a point is at most this far from the house's outline, or the shop is left out

const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])c=!c;}return c;};
const onRing=(r,x,z)=>{let best=null;for(let i=0;i+1<r.length;i++){const a=r[i],q=r[i+1],dx=q[0]-a[0],dz=q[1]-a[1],L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L)),px=a[0]+dx*t,pz=a[1]+dz*t,d=Math.hypot(x-px,z-pz);if(!best||d<best.d)best={d,p:[px,pz],i};}return best;};
// A shop's place on its house: both points moved onto the outline, `out` the way the front looks. -> {name,kind,a,b,out,door} | null
export function shopFront(shop,ring){const A=onRing(ring,...shop.from),B=onRing(ring,...shop.to);if(!A||!B||A.d>SNAP||B.d>SNAP)return null;
 const dx=B.p[0]-A.p[0],dz=B.p[1]-A.p[1],len=Math.hypot(dx,dz);if(len<2)return null;let ox=-dz/len,oz=dx/len;const mx=(A.p[0]+B.p[0])/2,mz=(A.p[1]+B.p[1])/2;
 if(inside(ring,mx+ox*.6,mz+oz*.6)){ox=-ox;oz=-oz;}if(inside(ring,mx+ox*.6,mz+oz*.6))return null; // not a front: a house on both sides
 return {name:shop.name,kind:shop.kind,a:A.p.map(v=>+v.toFixed(2)),b:B.p.map(v=>+v.toFixed(2)),out:[+ox.toFixed(3),+oz.toFixed(3)],door:shop.door,...(shop.band?{band:shop.band,ink:shop.ink}:{}),...(shop.awning?{awning:shop.awning}:{}),...(shop.plate?{plate:shop.plate}:{}),...(shop.windows?{windows:true}:{})};}

// The wall the game draws is the city's 3D model, and it stands off the mapped outline (10 to 20 cm out at Nørreport: the
// first shop fronts were laid 7 cm off the outline and lay inside the wall). The front is moved onto the model's wall: of the
// model's wall triangles that look the front's way, along the front and in the ground storey, the plane that holds the
// most wall. tris: [[x,y,z]*3]. -> metres out from the front's line (negative: in), or null
export const WALL={reach:3.5,turn:.94,high:4.2,bin:.05,least:2,some:.5,step:.03,margin:.1,front:3,behind:1.5,sample:.25,heights:[1.5,3.05],proud:.07};
export function wallOffset(front,tris,W=WALL,wantClear=false){const [ax,az]=front.a,[bx,bz]=front.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=front.out,bins=new Map();let low=Infinity;
 const near=[];for(const t of tris){const e1=[t[1][0]-t[0][0],t[1][1]-t[0][1],t[1][2]-t[0][2]],e2=[t[2][0]-t[0][0],t[2][1]-t[0][1],t[2][2]-t[0][2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],l=Math.hypot(...n);if(l<1e-6)continue;
  if(Math.abs(n[1])/l>.2||Math.abs(n[0]*ox+n[2]*oz)/l<W.turn)continue;const c=[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][2]+t[1][2]+t[2][2])/3],along=(c[0]-ax)*ux+(c[1]-az)*uz,off=(c[0]-ax)*ox+(c[1]-az)*oz;
  if(Math.abs(off)>W.reach)continue;const s=t.map(v=>(v[0]-ax)*ux+(v[2]-az)*uz),s0=Math.max(0,Math.min(...s)),s1=Math.min(len,Math.max(...s));if(s1-s0<.2)continue;const y=Math.min(t[0][1],t[1][1],t[2][1]);low=Math.min(low,y);near.push({off,y,width:s1-s0,along,s0,s1});}
 for(const q of near){if(q.y>low+W.high)continue;const k=Math.round(q.off/W.bin);bins.set(k,(bins.get(k)||0)+q.width);}
 let best=null;for(const [k,w] of bins){const sum=w+(bins.get(k-1)||0)+(bins.get(k+1)||0);if(!best||sum>best.sum+1e-6||Math.abs(sum-best.sum)<=1e-6&&k>best.k)best={k,sum};}
 if(!best||best.sum<W.least)return null;
 // The wall along a front is not always one plane: a stretch may stand 5 to 10 cm further out (a pilaster, the next
 // house's wall), and a front laid on the plane behind it lay inside that stretch, only its frame showing ("the brick
 // wall goes through the sign", Daniel, 25 Dec 2026). The front goes on the outermost of the planes taken as one, and
 // `clear` is the longest stretch of it with no wall of the ground storey further out (step: 3 cm and more, within a metre).
 let k=best.k;if((bins.get(k+1)||0)>=W.some)k++;const off=+(k*W.bin).toFixed(2);
 const blocks=near.filter(q=>q.y<=low+W.high&&q.off>off+W.step&&q.off<off+1).map(q=>[q.s0,q.s1]).sort((p,q)=>p[0]-q[0]);let at=0,clear=[0,0];
 for(const [p,q] of [...blocks,[len,len]]){if(p-at>clear[1]-clear[0])clear=[at,p];at=Math.max(at,q);}
 return wantClear?{off,clear:[+clear[0].toFixed(2),+clear[1].toFixed(2)],len}:off;}
// Is a point of the front behind a wall? A ray from it, the way the front looks, against every triangle of the model near
// it (a wall turned away from the front too: at the corner of the office building the model's wall leaves the mapped
// outline at an angle, and a front parallel to the outline ran into it: "PORTBA", the rest of the sign in the wall).
export function behindWall(p,dir,tris,reach=WALL.behind){for(const t of tris){const [a,b,c]=t,e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],h=[dir[1]*e2[2]-dir[2]*e2[1],dir[2]*e2[0]-dir[0]*e2[2],dir[0]*e2[1]-dir[1]*e2[0]],det=e1[0]*h[0]+e1[1]*h[1]+e1[2]*h[2];if(Math.abs(det)<1e-9)continue;
  const s=[p[0]-a[0],p[1]-a[1],p[2]-a[2]],u=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])/det;if(u<0||u>1)continue;const q=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],v=(dir[0]*q[0]+dir[1]*q[1]+dir[2]*q[2])/det;if(v<0||u+v>1)continue;
  const d=(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])/det;if(d>.005&&d<=reach)return true;}return false;}
export function onWall(front,tris,{ground=null}={}){const w=wallOffset(front,tris,WALL,true);if(w===null)return null;const {off,len}=w,[ox,oz]=front.out,[ax,az]=front.a,[bx,bz]=front.b,ux=(bx-ax)/len,uz=(bz-az)/len;
 // the stretch that is seen: no wall further out in the same plane's direction (wallOffset), and no wall of any kind in front of the band or the glass
 let clear=w.clear;{const low=ground??Math.min(...tris.flatMap(t=>t.map(v=>v[1]))),hid=[];for(let s=WALL.sample/2;s<len;s+=WALL.sample)if(WALL.heights.some(h=>behindWall([ax+ux*s+ox*(off+WALL.proud),low+h,az+uz*s+oz*(off+WALL.proud)],[ox,0,oz],tris)))hid.push([s-WALL.sample/2,s+WALL.sample/2]);
  if(hid.length){let at=clear[0],best=[0,0];for(const [p,q] of [...hid.filter(([p,q])=>q>clear[0]&&p<clear[1]),[clear[1],clear[1]]]){if(p-at>best[1]-best[0])best=[at,Math.min(p,clear[1])];at=Math.max(at,q);}clear=best;}}
 let [c0,c1]=clear;if(c0>0)c0+=WALL.margin;if(c1<len)c1-=WALL.margin;if(c1-c0<WALL.front)return null; // no stretch of one wall long enough for a shop
 const pt=s=>[+(ax+ux*s+ox*off).toFixed(2),+(az+uz*s+oz*off).toFixed(2)];return {...front,a:pt(c0),b:pt(c1),moved:off,...(c0>0||c1<len?{cut:+(len-(c1-c0)).toFixed(2)}:{})};}

// An open end of a covered walk: the model's own wall across the walk there (the house's corner), found from the front's
// end outward. -> {s: where it stands along the front (from front.a), open: how far back from the front it runs, at most
// the walk's depth} | null (no such wall within reach: the end stays closed).
export const SIDE={in:.6,out:2.5,thin:.3,front:.3};
export function sideWall(front,tris,end,depth,top){const [ax,az]=front.a,[bx,bz]=front.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=front.out;let best=null;
 for(const t of tris){const e1=[t[1][0]-t[0][0],t[1][1]-t[0][1],t[1][2]-t[0][2]],e2=[t[2][0]-t[0][0],t[2][1]-t[0][1],t[2][2]-t[0][2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],l=Math.hypot(...n);if(l<1e-6)continue;
  if(Math.abs(n[1])/l>.2||Math.abs(n[0]*ux+n[2]*uz)/l<WALL.turn)continue;const s=t.map(v=>(v[0]-ax)*ux+(v[2]-az)*uz),o=t.map(v=>(v[0]-ax)*ox+(v[2]-az)*oz);
  if(Math.max(...s)-Math.min(...s)>SIDE.thin||Math.min(t[0][1],t[1][1],t[2][1])>top-.5)continue;const at=(Math.min(...s)+Math.max(...s))/2,beyond=end?at-len:-at;
  if(beyond<-SIDE.in||beyond>SIDE.out||Math.max(...o)<-depth||Math.min(...o)>SIDE.front)continue;
  if(!best||beyond<best.beyond-.05)best={beyond,s:at,back:-Math.min(...o)};else if(Math.abs(beyond-best.beyond)<=.05)best.back=Math.max(best.back,-Math.min(...o));}
 return best&&{s:+best.s.toFixed(2),open:+Math.min(depth,best.back).toFixed(2)};}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js');let b=fs.readFileSync(`${root}/city.pack`);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const data=expandCity(JSON.parse(b)),byId=new Map(data.buildings.map(h=>[h.id,h]));
 const index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),tiles=new Map(),tile=f=>{if(!tiles.has(f)){let t=fs.readFileSync(`${root}/${f}`);if(t[0]===0x1f&&t[1]===0x8b)t=zlib.gunzipSync(t);tiles.set(f,new Float32Array(t.buffer.slice(t.byteOffset,t.byteOffset+Math.floor(t.byteLength/4)*4)));}return tiles.get(f);};
 const wallsNear=f=>{const x0=Math.min(f.a[0],f.b[0])-WALL.reach,x1=Math.max(f.a[0],f.b[0])+WALL.reach,z0=Math.min(f.a[1],f.b[1])-WALL.reach,z1=Math.max(f.a[1],f.b[1])+WALL.reach,out=[];
  for(const t of index.tiles)for(const p of t.parts){const q=p.bbox;if(!q||q[2]<x0||q[0]>x1||q[3]<z0||q[1]>z1)continue;const a=tile(t.file);for(let i=p.start;i+2<p.start+p.count;i+=3){const v=[0,1,2].map(k=>[a[(i+k)*5],a[(i+k)*5+1],a[(i+k)*5+2]]);if(Math.max(v[0][0],v[1][0],v[2][0])>=x0&&Math.min(v[0][0],v[1][0],v[2][0])<=x1&&Math.max(v[0][2],v[1][2],v[2][2])>=z0&&Math.min(v[0][2],v[1][2],v[2][2])<=z1)out.push(v);}}return out;}; // a triangle that reaches into the box, not only one with a corner in it: a long plain wall is two triangles with their corners at the house's ends, and a shop in its middle found no wall (no. 92's 35 m front, 26 Dec 2026)
 const {setTerrain,decodeTerrain,groundAt}=await import('../src/terrain.js');{let raw=fs.readFileSync(`${root}/terrain.pack`);if(raw[0]===0x1f&&raw[1]===0x8b)raw=zlib.gunzipSync(raw);setTerrain(decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)));}
 const {SHOP,baseOf}=await import('../src/copenhagen/shops.js'),yOf=f=>{const len=Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]),ux=(f.b[0]-f.a[0])/len,uz=(f.b[1]-f.a[1])/len;return +baseOf(len,(t,o)=>groundAt(f.a[0]+ux*t+f.out[0]*o,f.a[1]+uz*t+f.out[1]*o)||0)[0].toFixed(2);}; // y: the height the front stands at, the highest ground along it (copenhagen/shops.js baseOf); top: where its band ends, which the house's first floor begins over (facade-renderer.js)
 const shops=[];for(const s of SHOPS){const ring=byId.get(s.house)?.rings?.[0],f0=ring&&shopFront(s,ring);if(!f0){console.log(s.name+': no front found on '+s.house);continue;}const f=onWall(f0,wallsNear(f0),{ground:groundAt((f0.a[0]+f0.b[0])/2+f0.out[0],(f0.a[1]+f0.b[1])/2+f0.out[1])||0});if(!f){console.log(s.name+': the 3D model has no wall along its front');continue;}const {moved,cut,...rest}=f;if(cut)console.log(`  ${s.name}: ${cut} m of its front left to a wall that stands further out`);{const y=yOf(f);shops.push({...rest,y,top:+(y+SHOP.band[1]).toFixed(2)});}console.log(`${s.place}: ${s.name} (${s.kind}; in reality ${s.real}), ${Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]).toFixed(1)} m of front, the model's wall ${moved} m out from the mapped outline`);}
 const arcades=[];for(const a of ARCADES){const ring=byId.get(a.house)?.rings?.[0],f0=ring&&shopFront({name:a.name,kind:'arcade',from:a.from,to:a.to,door:.5},ring),f=f0&&(a.model?{...f0,a:a.model[0],b:a.model[1],out:modelOut(a.model,f0.out)}:onWall(f0,wallsNear(f0)));if(!f){console.log(a.name+': no wall for the covered walk');continue;}
  let ends=null;if(a.open){ // from the house's corner to its corner: the front's ends go to the model's side walls, which are cut out under the ceiling (arcade-cut.js)
   let top0=-Infinity;{const l0=Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]),u0=[(f.b[0]-f.a[0])/l0,(f.b[1]-f.a[1])/l0];for(let s=0;s<=l0;s+=2)top0=Math.max(top0,groundAt(f.a[0]+u0[0]*s+f.out[0]*.4,f.a[1]+u0[1]*s+f.out[1]*.4)||0);top0+=a.h;
    const tris=wallsNear(f),w0=sideWall(f,tris,0,a.depth,top0),w1=sideWall(f,tris,1,a.depth,top0),pt=s=>[+(f.a[0]+u0[0]*s).toFixed(2),+(f.a[1]+u0[1]*s).toFixed(2)],A=w0?pt(w0.s):f.a,B=w1?pt(w1.s):f.b;
    ends=[w0?w0.open:0,w1?w1.open:0];console.log(`  ${a.name}: open at its ends ${ends.join(' m and ')} m deep (the model's side walls ${w0?w0.s:'none'} and ${w1?(w1.s-l0).toFixed(2):'none'} m from the front's ends)`);f.a=A;f.b=B;}}
  const len=Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]),ux=(f.b[0]-f.a[0])/len,uz=(f.b[1]-f.a[1])/len,[ox,oz]=f.out,at=(s,o)=>[+(f.a[0]+ux*s+ox*o).toFixed(2),+(f.a[1]+uz*s+oz*o).toFixed(2)];
  let ground=-Infinity;for(let s=0;s<=len;s+=2)for(const o of [.4,-a.depth/2])ground=Math.max(ground,groundAt(...at(s,o))||0); // the ceiling is a.h over the highest ground along the walk
  const own=a.look?index.tiles.flatMap(t=>t.parts).find(p=>p.id==='kk-'+a.house):null,wall=own?.color?'#'+own.color.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join(''):null; // a walk in the house's own stuff: the wall colour of the model's part
  arcades.push({a:f.a,b:f.b,out:f.out,depth:a.depth,h:a.h,top:+(ground+a.h).toFixed(2),every:a.every,...(ends?.some(w=>w>0)?{ends}:{}),...(a.look?{look:a.look,...(wall?{wall}:{})}:{})});console.log(`${a.place}: covered walk at ${a.name}, ${len.toFixed(1)} m, ${a.depth} m deep`);
  for(const s of a.shops||[]){{const w={name:s.name,kind:s.kind,a:at(s.span[0],-a.depth),b:at(Math.min(s.span[1],len-.3),-a.depth),out:f.out,door:s.door,...(s.band?{band:s.band,ink:s.ink}:{})};shops.push({...w,y:yOf(w),top:arcades.at(-1).top});} /* top: the walk's ceiling */console.log(`  in the walk: ${s.name} (${s.kind}; in reality ${s.real})`);}}
 if(WRITE){fs.writeFileSync(`${root}/shops.json`,JSON.stringify({source:'scripts/shops.mjs: real shops\' places, made-up names',shops,arcades}));console.log('written',`${root}/shops.json`);}
}
