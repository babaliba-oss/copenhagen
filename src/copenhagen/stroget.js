// Strøget's floor (round 84, 30 Dec 2026; docs/places/frederiksberggade.md). The walking street is grey granite slabs laid
// in rows across the street; the game had the pale concrete slabs of every pavement. Each stretch named here gives its
// own paving (the pack's polygons of that name) to the ground tiles as squares with a key that carries the street's way
// (surface-tiles.js paveKey), and the ground shader lays the rows across it. A new stretch: its name and its way.
import {paveKey} from '../surface-tiles.js';

export const STROGET=[{name:'Frederiksberggade',along:[.78,-.626]}, // from the City Hall Square to Gammeltorv: the way the street runs (x east, z south)
 {name:'Nygade',along:[.857,-.515]},{name:'Vimmelskaftet',along:[.99,-.1]}]; // round 85: on from the two squares to Amagertorv (Vimmelskaftet bends: the way of its long middle part)
// The two squares Strøget crosses are setts all over (round 85; docs/places/gammeltorv-nytorv.md): their own paving takes the setts' key.
export const SETT_PLACES=['Gammeltorv','Nytorv'];
// pavement: the pack's. -> [{name, ring, bbox, key}] for surface-tiles.js setSettSquares
export function strogetSquares(pavement,S=STROGET,P=SETT_PLACES){const out=[];
 for(const name of P)for(const p of pavement||[]){const ring=p?.name===name&&p.rings?.[0];if(!ring||ring.length<3)continue;const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);out.push({name:'Strøget: '+name,ring,bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});} // no key: the setts'
 for(const st of S){const key=paveKey(...st.along);for(const p of pavement||[]){const ring=p?.name===st.name&&p.rings?.[0];if(!ring||ring.length<3)continue;const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);
   out.push({name:'Strøget: '+st.name,ring,bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],key});}}
 return out;}
