import * as THREE from 'three';
import {WEATHER_UNIFORMS} from './weather.js';
// Glass that mirrors what is before it (Daniel, 28 Dec 2026, of a page with one street of Zürich: "how did they make it so
// qualitative?": there every pane mirrors the sky; ours were a flat tone, lighter toward the top). Each pane now shows the sky
// where its mirror image looks up, a row of house fronts under a skyline that changes along the street where it looks across,
// the street's grey below, and the sun's glint; more of it the flatter one looks along the glass, as glass does, and what is
// behind the pane (the room's tone, a curtain, a blind) through the rest. No texture and no second pass: a few lines in the
// fronts' own shader, from the sky's own colours and the sun's own place (linkGlassSky hands them over; main.js), so the
// glass changes with the weather and the hour. Dimmed after dark, when the lit rooms are what one sees.
export const GLASS_SKY={uGlassZenith:{value:new THREE.Color(.21,.42,.78)},uGlassHorizon:{value:new THREE.Color(.7,.8,.9)},uGlassSun:{value:new THREE.Vector3(-.46,.75,.46)},uGlassMirror:{value:1}};
export function linkGlassSky(u){if(u?.uZenith?.value)GLASS_SKY.uGlassZenith.value=u.uZenith.value;if(u?.uHorizon?.value)GLASS_SKY.uGlassHorizon.value=u.uHorizon.value;if(u?.uSunDir?.value)GLASS_SKY.uGlassSun.value=u.uSunDir.value;return GLASS_SKY;}
export const GLASS_MIRROR={least:.28,most:.94,skyline:[.09,.27],night:.3,through:.66}; // least: looked at square on, a pane is mostly what is behind it (at .4 every window on a pale front was a pale patch)
const MIRROR_GLSL=`
if(vGlassW>.5&&uGlassMirror>0.){
 vec3 gN=nonPerturbedNormal,gV=normalize(vViewPosition),gR=normalize((vec4(reflect(-gV,gN),0.)*viewMatrix).xyz); // the pane's own normal: the wall's grain turns 'normal' (facade-grain.js), and a mirror on it was frosted glass
 float gDay=dot(uGlassHorizon,vec3(.3333));
 vec3 gSky=mix(uGlassHorizon,uGlassZenith,smoothstep(0.,.55,gR.y));
 float gCell=floor(atan(gR.z,gR.x)*5.5+vLitCell.y*.02),gH=fract(sin(gCell*12.9898)*43758.5453),gTop=${GLASS_MIRROR.skyline[0].toFixed(3)}+${GLASS_MIRROR.skyline[1].toFixed(3)}*gH;
 vec3 gHouse=mix(vec3(.5,.37,.29),vec3(.66,.62,.54),fract(gH*7.31))*(gDay*.62+.05); // dimmer than the sky: a front across the street, not a lamp
 float gAz=atan(gR.z,gR.x),gFine=1.-smoothstep(.18,.45,max(fwidth(gR.y)*38.,min(fwidth(gAz),.2)*46.)); // where a screen point holds half a row and more the rows go: at a low drawing size they were a grain over the pane from 8 m
 gHouse*=mix(.82,.74+.26*step(.5,fract(gR.y*38.))*step(.35,fract(gAz*46.)),gFine); // rows of windows in the fronts across
 vec3 gRefl=mix(gHouse,gSky,smoothstep(gTop-.01,gTop+.01,gR.y));
 gRefl=mix(vec3(.2,.2,.19)*(gDay+.25),gRefl,smoothstep(-.07,0.,gR.y));
 gRefl+=vec3(1.,.95,.84)*pow(max(dot(gR,normalize(uGlassSun)),0.),160.)*2.2;
 float gK=mix(${GLASS_MIRROR.least.toFixed(2)},${GLASS_MIRROR.most.toFixed(2)},pow(1.-max(dot(gV,gN),0.),4.))*mix(1.,${GLASS_MIRROR.night.toFixed(2)},uNight)*uGlassMirror;
 gK*=1.-${GLASS_MIRROR.through.toFixed(2)}*smoothstep(.14,.5,dot(diffuseColor.rgb,vec3(.3333))); // a bright room, a curtain, a shop's display show through the mirror; dark glass is all mirror
 outgoingLight=mix(outgoingLight,gRefl,gK);
}
`;
// Lit windows after dark: about half of all window glass glows warm when the night look is on
// (WEATHER_UNIFORMS.night). Which windows are lit is a hash of a ~2 x 3 m world cell, so a window stays lit
// or dark as you move, and neighbours differ like real flats do. Zero cost in daylight (uNight = 0).
// {attribute:'aGlass'}: a combined facade mesh where only vertices with aGlass = 1 are glass (they also get
// glass roughness); everything else in the mesh stays as it is.
export function litWindows(material,{attribute=null}={}){
 const prev=material.onBeforeCompile;
 material.onBeforeCompile=(shader,renderer)=>{prev?.(shader,renderer);
  shader.uniforms.uNight=WEATHER_UNIFORMS.night;Object.assign(shader.uniforms,GLASS_SKY);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLitCell;varying float vGlassW;'+(attribute?`attribute float ${attribute};`:'')).replace('#include <project_vertex>','#include <project_vertex>\nvLitCell=(modelMatrix*vec4(transformed,1.)).xyz;vGlassW='+(attribute||'1.')+';');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+(shader.fragmentShader.includes('uniform float uNight')?'':'uniform float uNight;')+'uniform vec3 uGlassZenith,uGlassHorizon,uGlassSun;uniform float uGlassMirror;varying vec3 vLitCell;varying float vGlassW;')
   .replace('#include <opaque_fragment>',MIRROR_GLSL+'#include <opaque_fragment>')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(attribute?'roughnessFactor=mix(roughnessFactor,.3,vGlassW);':''))
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{vec3 cell=floor(vLitCell*vec3(.38,.33,.38));float h=fract(sin(mod(dot(cell,vec3(1.,57.,113.)),997.)*1.371)*4375.85);float on=step(.48,h)*uNight*step(.5,vGlassW);vec3 warm=mix(vec3(1.,.66,.33),vec3(1.,.86,.62),fract(h*7.3));totalEmissiveRadiance+=warm*on*(.5+.35*fract(h*13.1));}');
 };
 const key=material.customProgramCacheKey?.bind(material);material.customProgramCacheKey=()=>(key?key():'')+'|lit-windows-mirror'+(attribute||'');
 return material;
}
