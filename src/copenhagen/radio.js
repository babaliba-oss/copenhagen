// GTA-style car radio for today's Copenhagen. Stations stream royalty-free recordings (public domain, CC0 or
// CC BY, listed with their sources in public/radio-stations.json) straight from the public library that hosts
// them, in a plain <audio> element. Each station runs like a broadcast: its playlist loops on a clock that keeps
// going while you are out of the car, so getting back in finds it mid-song. It moves on to the next station by itself
// after two songs (AUTO); L tunes to the next station (Shift+L back) and holds it, "Radio off" is one of the stops; it plays only while you drive with the sound on. A station that cannot
// be reached (offline, a moved file) skips the track, and after a few misses shows "no signal" for a while.
// Getting in announces the station and what is on air (main.js shows it on the "now playing" card). The station is
// connected to before the first drive (prime) and the game's own tune waits while one tunes in (tuning).
export const RADIO_OFF=0;
// The radio moves on to the next station by itself when AUTO.songs songs have played to their end, so a long drive hears
// every station (Daniel, 24 Dec: "is the music not changing? I see nyhavn jazz ever since we started"; 25 Dec: it should
// be the default "so we have more genres"). A station you tune to yourself (L, Shift+L, the card) stays for the rest of
// the visit: next() holds it. "Radio off" stays off.
export const AUTO={songs:2};

// The station you last chose comes back on your next drive (0: you switched the radio off); the very first drive
// tunes to station 1, GTA style. Storage can be missing or throw (private mode, blocked site data): that only
// forgets the choice.
export const RADIO_KEY='gtc.radio';
export function storedStation(storage){
 try{const v=(storage??globalThis.localStorage)?.getItem(RADIO_KEY);if(v!=null&&/^\d+$/.test(v))return +v;}catch{}
 return 1;
}
export function storeStation(station,storage){try{(storage??globalThis.localStorage)?.setItem(RADIO_KEY,String(station));}catch{}}

// Where in its playlist a station is at time t (seconds): the track and the offset into it. Tracks without a known
// length count as 4 minutes on the clock (they then simply play from the start).
export function stationPosition(station,t){
 const tracks=station.tracks||[];if(!tracks.length)return null;
 const len=tr=>tr.seconds>20?tr.seconds:240,total=tracks.reduce((s,tr)=>s+len(tr),0);
 let p=((t+(station.offset||0))%total+total)%total;
 for(let i=0;i<tracks.length;i++){const l=len(tracks[i]);if(p<l)return {index:i,offset:tracks[i].seconds>20?p:0};p-=l;}
 return {index:0,offset:0};
}

// initial: the station to start on (0 = Radio off), clamped to the stations there are; nothing plays until you drive.
export function createRadio({stations=[],banner=null,initial=RADIO_OFF,clock=()=>performance.now()/1000,audio=null,random=Math.random,auto=true}={}){
 const list=stations.filter(s=>s.tracks?.length).map(s=>({...s,offset:random()*3600}));
 const player=audio||(typeof Audio!=='undefined'?new Audio():null);
 if(player){player.preload='auto';player.volume=0;}
 let songs=0,held=false; // songs played to their end on this station; held: tuned by hand
 let loadAt=0,tuneAt=0,sounded=false,primed=false,station=Math.max(0,Math.min(list.length,initial|0)),active=false,track=null,failures=0,silentUntil=0,silentFor=null,volume=0,target=0,pendingSeek=0,tuned=null;
 const current=()=>station>0?list[station-1]:null;
 // 'No signal' is the station that failed: one host down silenced every station for 45 s (L to the next one said No signal too).
 const muted=s=>s===silentFor&&clock()<silentUntil;
 function show(text,sub=''){banner?.(text,sub);}
 function load(index,offset,play=true){
  const s=current();if(!s||!player)return;
  track={station:s,index};pendingSeek=offset>3?offset:0;tuned=s;loadAt=tuneAt=clock();sounded=false;
  player.src=s.tracks[index].url;player.load?.();
  if(!play)return;
  const p=player.play?.();if(p?.catch)p.catch(()=>{}); // a refused play (no gesture yet) retries on the next update
 }
 // Always followed by announce(), which also says "No signal" while the station cannot be reached.
 function tune(){const s=current();if(!s){track=null;tuned=null;player?.pause?.();return;}
  if(muted(s))return;
  const pos=stationPosition(s,clock());if(pos)load(pos.index,pos.offset);}
 const credit=tr=>`${tr.title}${tr.artist?' · '+tr.artist:''}${tr.licence&&!/public domain/i.test(tr.licence)?` (${tr.licence})`:''}`; // CC BY needs the credit on screen
 function nextTrack(ended=false){if(!track)return;
  if(ended&&auto&&!held&&list.length>1&&station>0&&track.station===current()&&++songs>=AUTO.songs){songs=0;for(let k=0;k<list.length;k++){station=station%list.length+1;if(!muted(current()))break;} // the next station that can be reached
   if(muted(current())){track=null;tuned=null;player?.pause?.();}else tune();if(active)announce();return;}
  const s=track.station,i=(track.index+1)%s.tracks.length;load(i,0);if(active)show(s.name,credit(s.tracks[i]));}
 if(player){
  player.addEventListener?.('loadedmetadata',()=>{if(pendingSeek&&Number.isFinite(player.duration)&&pendingSeek<player.duration-8){try{player.currentTime=pendingSeek;}catch{}}pendingSeek=0;});
  player.addEventListener?.('playing',()=>{failures=0;sounded=true;});
  player.addEventListener?.('ended',()=>nextTrack(true));
  player.addEventListener?.('error',()=>fail());
 }
 function fail(){{if(!track)return;if(primed&&!active){primed=false;track=null;tuned=null;return;} /* the early connection did not come up: the drive tunes in as usual */failures++;
   if(failures>=3){silentUntil=clock()+45;silentFor=track.station;failures=0;show(track.station.name,'No signal');track=null;player.pause?.();return;}
   setTimeout(()=>{if(track&&active)nextTrack();},800);}}
 function unprime(){if(primed&&!active){primed=false;track=null;tuned=null;player?.pause?.();}} // another station chosen before the drive
 // The station and what is on: the track loaded (it moves on after a failed one), else where the broadcast is.
 function announce(){const s=current();if(!s){show('Radio off');return;}
  if(muted(s)){show(s.name,'No signal');return;}
  const tr=track?.station===s?s.tracks[track.index]:s.tracks[stationPosition(s,clock())?.index];show(s.name,tr?credit(tr):s.genre||'');}
 return {
  get station(){return station;},
  get stations(){return list;},
  get playing(){return !!(active&&track&&player&&(sounded||!player.paused&&player.readyState>=3));}, // the track has sounded (a buffering pause mid-song does not swap the game's own music back in)
  // Tuning in: a station is chosen and has not answered yet. For up to 12 s the game's own tune holds off (main.js):
  // the library takes 5-10 s to answer, and every drive opened with those seconds of generated fiddle before the
  // station's song cut in mid-bar over it. A station that stays silent longer gets the game's tune after all.
  get tuning(){return !!(active&&track&&player&&!sounded&&clock()-tuneAt<12);},
  // Before the first drive (main.js, once the game is ready): connect to the station and buffer what it is playing, so
  // the song is there when the car pulls away. Nothing sounds: the element is loaded, not played. The broadcast runs on
  // a few seconds while the start card is up; the drive picks the song up where this left it.
  prime(){if(active||track||!player)return;const s=current();if(!s||muted(s))return;const pos=stationPosition(s,clock());if(pos){load(pos.index,pos.offset,false);primed=true;}},
  // the track now on air (for the now-playing card and the credits line)
  nowPlaying(){return track?track.station.tracks[track.index]:null;},
  get held(){return held;}, // tuned by hand: it does not move on by itself
  next(step=1){if(!list.length){show('No stations');return;}station=((station+step)%(list.length+1)+list.length+1)%(list.length+1);held=station>0;songs=0;unprime();if(active)tune();announce();return station;},
  set(i){station=Math.max(0,Math.min(list.length,i|0));songs=0;unprime();if(active)tune();announce();},
  // every frame: on (driving, sound on) or off; fades the volume and keeps the station tuned. Coming on announces
  // the station, so the card comes up with it (and with "Radio off" when that is the choice).
  update(dt,{on=false,level=.55}={}){
   if(on!==active){active=on;if(active){if(primed&&track?.station===current())loadAt=tuneAt=clock();else tune();primed=false;announce();}else{track=null;tuned=null;primed=false;}}
   else if(active&&!track&&station>0&&silentUntil&&clock()>=silentUntil){silentUntil=0;tune();announce();} // after a 'no signal' spell, try the station again
   target=active&&track?level:0;volume+=(target-volume)*Math.min(1,dt*3);
   if(player){player.volume=Math.max(0,Math.min(1,volume));if(!active&&volume<.01&&!player.paused)player.pause?.();
    if(active&&track&&player.paused&&player.readyState>=2){const p=player.play?.();if(p?.catch)p.catch(()=>{});}
    if(active&&track&&player.readyState>=3)loadAt=clock(); /* loadAt: the last moment the track had data */
    if(active&&track&&player.readyState<3&&clock()-loadAt>(sounded?30:20)){loadAt=clock();fail();}} // a host that never answers counts as a failure, not silence; it counts from the last data, not the load (a short buffer 12 s into a song skipped it, and three skips meant 45 s of 'No signal')
  },
  dispose(){player?.pause?.();if(player)player.src='';}
 };
}
