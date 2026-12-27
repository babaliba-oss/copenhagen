// Footprints the 3D model does not cover, which main.js draws itself ("Unmodelled houses"): 1,423 of today's
// Copenhagen's 21,146. Each stood as a little house: a box in a town-house colour with the wall shader's windows.
//
// Two kinds of them are no house:
//  - a column. The Liberty Column on Vesterbrogade (Frihedsstøtten, a footprint 9 m square named so) stood as a grey
//    house 9 m square and 10 m high with windows, in the middle of the street (the robot helper's picture, 27 Dec
//    2026; street view, Oct 2024: an obelisk of red sandstone on a pale stone base inside a railing). A footprint
//    whose name says column or obelisk is drawn as one: steps on the footprint, a pedestal, a tapering shaft.
//  - a shed. 809 of the footprints are under 40 m2, 688 of them with no height of their own (OpenStreetMap's 10 m
//    default): bicycle sheds, bin stores, garden sheds. They stood 3.5 m high in ochre, cream or brick red with a row
//    of windows (two of them at the school yard's corner on Bådsmandsstræde, where a street view of Aug 2021 has a
//    brick wall and nothing over it). A shed is SHED.height high, under the 3.2 m from which the wall shader paints
//    windows, in a shed's colours: tarred or weathered boards, grey render, dark green.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const SHED={below:40,height:2.6,walls:['#5b4a3c','#6e6257','#45403b','#7a6a55','#4f5a4a','#8a7f70','#7b4a3a'],roof:'#3b3835'};
export const PAVILION=/^(train_station|station|elevator|shelter|kiosk|toilets|service|guardhouse|transformer_tower|ticket_booth)$/;
const SHED_KINDS=/^(yes|shed|hut|garage|garages|allotment_house|)$/;
const boxArea=b=>(b.bbox[2]-b.bbox[0])*(b.bbox[3]-b.bbox[1]);
// a small footprint with no name and no height of a house (none of its own: 10 is the default; or one up to 4.5 m): a shed
export const isShed=b=>boxArea(b)<SHED.below&&SHED_KINDS.test(b.kind||'')&&!PAVILION.test(b.kind||'')&&!(b.height>4.5&&b.height!==10)&&!b.name;
// A footprint that was looked at (house-colours.json `footprints`, by the pack's id): what stands there is a wall or a
// shed of its own colour and height with nothing in it. Sankt Petri's churchyard wall on Sankt Peders Stræde (old red
// brick, 3 m, a coping of red pantiles; street view, Oct 2024) has a shed's footprint along the pavement in the pack
// and stood as a pale grey box; the two at the Gymnasium's corner are its red brick yard wall. -> how many were set
const rgbHex=h=>/^#[0-9a-f]{6}$/i.test(h||'')?h.toLowerCase():null;
export function seenFootprints(buildings,file){const F=file?.footprints;if(!F)return 0;let n=0;
 for(const b of buildings||[]){const s=F[b.id];if(!s||!rgbHex(s.wall))continue;b.seen={wall:rgbHex(s.wall),roof:rgbHex(s.roof)||rgbHex(s.wall),...(s.height>0?{height:s.height}:{})};n++;}
 return n;}
export const COLUMN={names:/(støtten?|obelisk(en)?|søjlen?)$/i,height:20,steps:[[1,.45],[.82,.45],[.64,.5]],pedestal:[.4,4.4],shaft:[.17,.105],stone:'#b9b2a4',shaft_colour:'#9a6b57'}; // steps: [share of the footprint's width, height]; pedestal: [share, top]; shaft: half widths at foot and top as shares of the footprint's width
export const isColumn=b=>COLUMN.names.test((b.name||'').trim());
// The column on its footprint: -> a BufferGeometry with position, normal and color, standing on `base`
export function columnGeometry(b,base=0){
 const bb=b.bbox,cx=(bb[0]+bb[2])/2,cz=(bb[1]+bb[3])/2,w=Math.min(bb[2]-bb[0],bb[3]-bb[1]),H=b.height>2&&b.height!==10?b.height:COLUMN.height,parts=[];
 const tint=(g,hex)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;};
 let y=base;for(const [share,h] of COLUMN.steps){const g=new THREE.BoxGeometry(w*share,h,w*share);g.translate(cx,y+h/2,cz);parts.push(tint(g,COLUMN.stone));y+=h;}
 const [ps,pTop]=COLUMN.pedestal,ped=new THREE.BoxGeometry(w*ps,base+pTop-y,w*ps);ped.translate(cx,(y+base+pTop)/2,cz);parts.push(tint(ped,COLUMN.stone));const cap=new THREE.BoxGeometry(w*ps*1.12,.3,w*ps*1.12);cap.translate(cx,base+pTop+.15,cz);parts.push(tint(cap,COLUMN.stone));
 // the shaft: a square prism that tapers, and a point on top (a cylinder of four sides, turned so its faces look along the footprint's axes)
 const y0=base+pTop+.3,tip=1.2,r=Math.SQRT2*w,shaft=new THREE.CylinderGeometry(r*COLUMN.shaft[1],r*COLUMN.shaft[0],base+H-tip-y0,4,1);shaft.rotateY(Math.PI/4);shaft.translate(cx,(y0+base+H-tip)/2,cz);parts.push(tint(shaft,COLUMN.shaft_colour));
 const point=new THREE.ConeGeometry(r*COLUMN.shaft[1],tip,4,1);point.rotateY(Math.PI/4);point.translate(cx,base+H-tip/2,cz);parts.push(tint(point,COLUMN.shaft_colour));
 const merged=mergeGeometries(parts);parts.forEach(g=>g.dispose());merged.computeVertexNormals();return merged;
}
