// An even frame rate the phone can hold, instead of the fastest one it sometimes reaches.
//
// A frame that is late for its slot is shown a whole screen refresh later, so a game that is a little too slow for 60
// does not run a little slower: it mixes frame lengths (17 and 33 ms on a 60 Hz screen; 17, 25 and 33 on a 120 Hz one),
// and that reads as stutter whatever the average says. The pacer draws on every n-th refresh, the smallest n the game
// keeps up with, and skips the refreshes between:
//   60 Hz screen: 60 or 30 fps.   120 Hz: 120, 60, 40 or 30.   90 Hz: 90, 45 or 30.   144 Hz: 144, 72, 48 or 36.
// It steps down when too many frames of the last few seconds were late, and after 15 s tries the next rate up for a
// few seconds, keeping it if it holds. A trial that fails is itself a stutter (half a second of it), so each failure
// doubles the wait before the next (15 s, 30 s, 1 min, 2 min: no longer, the street ahead is a different load from the
// one that failed, and the first step down of a visit is the start-up's own load).
// How many late frames are too many depends on what the step costs: halving the rate (60 to 30) takes a quarter of
// the frames late, a smaller step (60 to 40, 40 to 30) one in twenty (stepTol).
// Late frames are counted, not timed. Until 2026-12-16 it was the mean lateness that was compared, and one 60 ms frame
// (a tile landing, a collection) weighed as much as six that each slipped a refresh: two such frames in three seconds
// took a phone from 60 to 40, one or two failed a trial of 60, and with the waits doubling to ten minutes a Pixel 10
// Pro XL sat at "40 cap" in a street it had drawn at 60 the day before with twice the triangles. A frame three
// refreshes over or more is a one-off, not the rate: it is left out, unless a tenth of the frames are like it (then
// that is the rate).
// On a fast screen the top rate is given up for good once it has not been held: no trials above ~60 fps.
// even: use the screen's real rate (else every screen is taken for 60 Hz). main.js turns the pacer on for phones only.
// measure (with enabled false: computers): no refresh is skipped and no rate is held, but the frames are watched the same
// way, so the sharpener can tell whether the screen's own rate is being kept: `calm` counts the seconds since the last
// holdFor-second window with late frames, `late` and `frames` are the current window's.
export function createFramePacer({enabled=true,measure=false,even=true,slowMs=21,stepTol=.05,holdFor=3,retryEvery=15,retryMax=120,trialFor=4}={}){
 const halfTol=slowMs/16.7-1;
 let n=1,base=16.7,known=false,floor=1, // a frame on every n-th refresh of `base` ms; known: base is the screen's measured refresh; floor: no trials faster than this
  vsync=16.7,prev=0,last=0, // shortest callback interval seen (slowly forgotten), the previous callback, the last drawn frame
  seen=0, // callback intervals looked at while the screen's rate is not known
  wMs=0,wN=0,wT=0,since=0,retry=retryEvery,trial=0,calm=0;
 // A faster screen shows in the intervals between callbacks: a 120 Hz one gives 8.3, 16.7 and 25 ms, and 8.3 and 25 are
 // not multiples of 60 Hz's 16.7. A rate is taken once a dozen intervals have sat on its grid and off 60 Hz's, with
 // next to none (2%) off its own. Callback times that jitter by more than a millisecond fit no grid, and such a screen
 // is taken for a 60 Hz one, as every screen was; so is a fast screen whose frames all land on multiples of 16.7 ms.
 const RATES=[75,90,100,120,144,165,240].map(hz=>({ms:1000/hz,on:0,off:0})),miss=(d,ms)=>Math.abs(d-Math.max(1,Math.round(d/ms))*ms);
 const sixty=()=>Math.max(1,Math.round(16.7/base)), // the n nearest 60 fps
  next=k=>k<sixty()?sixty():k+1,tol=k=>next(k)/k>=1.9?halfTol:stepTol,
  buf=new Float32Array(720),window=()=>{wMs=wN=wT=0;};
 // The share of the window's frames that would miss their slot at every k-th refresh (over it by 0.4 of a refresh or more).
 const share=k=>{const count=Math.min(wN,buf.length);if(!count)return 0;const T=k*base,v=known?base:16.7;let late=0,jolt=0;
  for(let i=0;i<count;i++){const over=(buf[i]-T)/v;if(over>2.5)jolt++;else if(over>.4)late++;}
  return (late+(jolt>count*.1?jolt:0))/count;};
 return {
  // Held below about 60 fps (main.js gives quality up for it), and by how many steps.
  get half(){return n>sixty();},
  get slow(){return Math.max(0,n-sixty());},
  // The frame interval being held (ms), 0 when every refresh is drawn.
  get cap(){return n>1?n*base:0;},
  // For the sharpener (adaptive-quality.js). calm: seconds the rate has been held since it last changed or was put on
  // trial. late: the share of the current window's `frames` frames that missed their slot (0 to 1). forgive(): start
  // that window afresh, so the late frames of a resolution that was tried and taken back do not also cost a rate.
  get calm(){return trial>0?0:calm;},
  get interval(){return n*base;}, // ms between drawn frames at the rate being held
  get frames(){return wN;},
  get late(){return share(n);},
  forgive(){window();},
  // true: skip this refresh (nothing is simulated or drawn). A frame is due half a refresh before its slot, so jitter in
  // the callback times does not push it to the next one.
  skip(now){
   if(!enabled&&!measure)return false;
   const d=now-prev;prev=now;if(d>3&&d<40)vsync=Math.min(vsync*1.002,d);
   if(even&&!known&&d>3&&d<60){seen++;const not60=miss(d,16.667)>2;for(const r of RATES){const m=miss(d,r.ms);if(m>1.2)r.off++;else if(m<.35&&not60)r.on++;}
    const r=seen>120?RATES.find(r=>r.on>=12&&r.off<=seen*.02):null; // the slowest rate that fits
    if(r){ // the same hold, counted in this screen's refreshes; if it was taken for a 60 Hz screen and held at 30, the rates between are tried soon
     const held=n>1?n*base:0;known=true;base=r.ms;n=held?Math.max(sixty(),Math.round(held/base)):1;if(held){floor=sixty();since=Math.max(since,retry-2);}calm=0;window();}}
   if(!enabled||n<2)return false;if(last&&now-last<n*base-(known?base:vsync)/2)return true;last=now;return false;},
  // frameMs: time since the last drawn frame; dt in seconds.
  record(frameMs,dt){
   if(!enabled&&!measure||!(frameMs>0)||frameMs>250)return;
   const T=n*base;if(wN<buf.length)buf[wN]=frameMs;wMs+=frameMs;wN++;wT+=dt;calm+=dt;
   if(!enabled){if(wT>=holdFor){if(share(1)>stepTol)calm=0;window();}return;} // watching only: the rate is the screen's own, n stays 1
   if(trial>0){ // trying the next rate up: back down at once when it is clearly not held, or when the late frames allowed for the whole trial are used up
    trial-=dt;const t=tol(n),f=share(n),count=Math.min(wN,buf.length);
    if(f*count>t*trialFor*1000/T||count>=30&&f>t*3){n=next(n);trial=0;since=0;last=0;retry=Math.min(retry*2,retryMax);window();}
    else if(trial<=0){trial=0;since=0;retry=retryEvery;window();}
    calm=0;return;
   }
   if(wT>=holdFor){const was=n;
    while(share(n)>tol(n)&&next(n)*base<=35)n=next(n); // straight to the rate these frames fit: 20 ms frames on a 120 Hz screen go from 120 to 40, not by way of 60
    window();if(n!==was){if(known)floor=sixty();since=0;last=0;calm=0;return;}}
   if(n>floor&&(since+=dt)>retry){n=n-1<sixty()?1:n-1;trial=trialFor;last=0;calm=0;window();}
  },
  // Something was given up for the frame rate since the step down (main.js): the rate above is worth trying again soon.
  soon(seconds=15){retry=Math.min(retry,seconds);},
  // For the resolution governor: the frame time it would see at 60 fps (a steady 30 or 40 is not a slow GPU).
  effective(frameMs){return n>1?frameMs*16.7/(n*base):frameMs;}
 };
}
