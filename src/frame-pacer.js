// Phones that cannot hold 60 fps ran at an uneven 35-50 fps, which reads as stutter. Such a device is held at an even
// 30 (a frame on every second vsync) instead; after 45 s it tries 60 again for a few seconds and keeps it if it holds.
// A trial that fails is itself a stutter, so each failure doubles the wait before the next (45 s, 90 s, ... 10 min).
//
// Screens faster than 60 Hz (even): a game that takes 10-14 ms a frame on a 120 Hz screen lands most frames on every
// second vsync and some on the next one, 8 and 17 ms frames mixed, which reads as stutter at "63 fps". Once the screen
// is known to be fast and the game is not keeping up with it, frames are held to every n-th vsync, the n nearest to
// 60 fps (120 Hz: 60, 144 Hz: 72, 90 Hz: 45), for the rest of the visit. The 30 fps fallback works from there as before.
// main.js turns this on for phones only.
export function createFramePacer({enabled=true,even=true,evenAfter=2,slowMs=21,holdFor=3,retryEvery=45,retryMax=600,trialFor=4}={}){
 let half=false,avg=16.7,slowFor=0,since=0,trial=0,last=0,prev=0,vsync=16.7,retry=retryEvery,fast=0,fastMs=8.3,fastDev=4,unevenFor=0,evenMs=0,evenVsync=0;
 return {
  get half(){return half;},
  // The frame interval held on a fast screen (ms), 0 when frames are not held.
  get even(){return evenMs;},
  // true: skip this vsync (nothing is simulated or drawn). A 30 fps frame is due 33 ms after the last; vsync jitter allowed.
  // The display's vsync is the shortest interval seen (slowly forgotten): due at 33 ms less half a vsync, so 60, 90 and 120 Hz
  // screens all land on an even 30 (a fixed 25 ms cut alternated 25 and 33 ms frames at 120 Hz).
  skip(now){const d=now-prev;prev=now;if(d>3&&d<40)vsync=Math.min(vsync*1.002,d);
   // A fast screen: vsyncs under 13 ms keep coming and all have the same length (a late callback on a 60 Hz screen
   // is followed by a short interval too, but those come in every length, and pile up just under the cut).
   fast*=.999;if(d>3&&d<13){fast++;fastDev+=(Math.abs(d-fastMs)-fastDev)*.1;fastMs+=(d-fastMs)*.1;}
   const due=half?33.3-vsync/2:evenMs?evenMs-evenVsync/2:0;
   if(!due)return false;if(last&&now-last<due)return true;last=now;return false;},
  // frameMs: time since the last drawn frame; dt in seconds.
  record(frameMs,dt){
   if(!(frameMs>0)||frameMs>250)return;
   const per=half?frameMs/2:frameMs;avg+=(per-avg)*.05;
   if(even&&!evenMs&&!half){ // a fast screen the game is not keeping up with
    unevenFor=fast>12&&fastMs<11.6&&fastDev<.3&&avg>fastMs*1.25?unevenFor+dt:0;
    if(unevenFor>evenAfter){evenVsync=fastMs;evenMs=Math.max(2,Math.round(16.7/fastMs))*fastMs;last=0;}
   }
   if(!enabled)return;
   const slow=slowMs*(evenMs||16.7)/16.7; // held at 45 fps (90 Hz), 22 ms is on time
   if(!half){
    if(trial>0){trial-=dt;if(avg>slow){half=true;since=0;trial=0;retry=Math.min(retry*2,retryMax);return;}if(trial<=0){trial=0;retry=retryEvery;}} // the 60 fps trial failed: back to 30, and longer until the next
    slowFor=avg>slow?slowFor+dt:0;if(slowFor>holdFor){half=true;since=0;slowFor=0;}
   }else if((since+=dt)>retry){half=false;trial=trialFor;avg=evenMs||16.7;slowFor=0;last=0;}
  },
  // Something was given up for the frame rate since the fall back to 30 (main.js): 60 is worth trying again soon.
  soon(seconds=15){retry=Math.min(retry,seconds);},
  // For the resolution governor: the frame time it would see at 60 fps (a steady 30, or 45 on a 90 Hz screen, is not a slow GPU).
  effective(frameMs){return half?frameMs/2:evenMs?frameMs*16.7/evenMs:frameMs;}
 };
}
