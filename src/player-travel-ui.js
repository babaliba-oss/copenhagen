import './player-travel.css';
import {padInUse} from './gamepad.js';

export function createTravelUI({interact,toggleRun,jump,focusWorld=()=>{},doc=document,now=()=>performance.now()}){
 const root=doc.createElement('section');root.id='travel-controls';root.setAttribute('aria-label','Travel actions');root.hidden=true;
 const action=doc.createElement('button'),run=doc.createElement('button'),hint=doc.createElement('span'),hop=doc.createElement('button');
 action.id='travel-action';action.type='button';run.id='travel-run';run.type='button';hint.id='travel-hint';
 action.addEventListener('click',()=>{interact(action.dataset.ride||null);focusWorld();});run.addEventListener('click',()=>{toggleRun?.();focusWorld();});hop.id='travel-jump';hop.type='button';hop.textContent='Jump';hop.addEventListener('click',()=>{jump?.();focusWorld();});root.append(action,run,hop,hint);doc.querySelector('#app').append(root);
 let previous=null,hintUntil=0,startedBefore=false;const seen=new Set();
 return {update(travel,{started,paused,mapOpen,busted=false,hidden=false}){
  if(!travel)return;const coarse=doc.body.classList.contains('touch'),pad=padInUse(doc),key=k=>pad?'Y · ':coarse?'':k+' · ';doc.body.dataset.travel=travel.mode; /* a pad in use: its buttons, on a phone too */
  if(started&&!startedBefore){hintUntil=now()+4500;seen.add(travel.mode);}startedBefore=started;
  const swim=travel.mode==='walk'&&!!travel.actor.swim,state=swim?'swim':travel.mode; // in the water: its own hint, the first time
  if(previous!==state){if(started&&!seen.has(state)){hintUntil=now()+(swim?6000:4000);seen.add(state);}previous=state;}
  const nearest=travel.mode==='walk'?travel.nearest():null,stopped=Math.abs(travel.actor.speed)<.35,showHint=now()<hintUntil;
  action.dataset.ride=nearest?.id||'';
  action.textContent=travel.mode==='walk'?nearest?`${key('F')}${nearest.mode==='car'?(doc.body.classList.contains('era-1760')?'Board the coach':nearest.label==='Bus'?'Take the bus':'Enter car'):nearest.mode==='boat'?'Take the boat':`Ride ${nearest.label.toLowerCase()}`}`:'':`${key('F')}${travel.mode==='car'?(doc.body.classList.contains('era-1760')?'Step down':'Get out'):'Get off'}`;
  action.hidden=travel.mode==='walk'?!nearest:!stopped||(!coarse&&!showHint);action.disabled=false;
  hop.hidden=!coarse||travel.mode!=='walk'||!jump||swim;run.hidden=!coarse||travel.mode!=='walk';run.textContent=travel.sprint?'Running':'Run';run.setAttribute('aria-pressed',String(!!travel.sprint));
  hint.textContent=pad?(swim?'Left stick to swim · the bank to climb out · Y at a boat':travel.mode==='walk'?'Left stick · hold A to run · L3 to jump':travel.mode==='car'?(doc.body.classList.contains('era-1760')?'Y to step down when stopped':'Y to get out when stopped'):travel.mode==='boat'?'RT to sail · A to brake · Y to get off':'RT to ride · A to brake · Y to get off'):coarse?'':swim?'W to swim · Shift for speed · the bank to climb out · F at a boat':travel.mode==='walk'?'WASD · Shift to run · Space to jump':travel.mode==='car'?(doc.body.classList.contains('era-1760')?'F to step down when stopped':'F to get out when stopped'):travel.mode==='boat'?'W / ↑ to sail · Space to brake · F to get off':'W / ↑ to ride · Space to brake · F to get off';hint.hidden=!showHint||coarse&&!pad||travel.mode!=='walk'&&!action.hidden; /* parked: 'F · Get out' already says it, and two F hints under the start toast was one too many */
  root.hidden=!started||paused||mapOpen||busted||hidden||(action.hidden&&run.hidden&&hop.hidden&&hint.hidden);
 }};
}
