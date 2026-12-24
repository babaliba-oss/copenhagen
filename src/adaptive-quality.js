// Dynamic resolution: trade a little sharpness for a steady frame rate.
// Drops quickly under sustained load, but climbs back slowly and never straight back into a level
// that just proved too slow — otherwise it oscillates, and every change is a visible resolution pop.
// Callers must apply a new scale BEFORE rendering: resizing the canvas clears it.
// start: the scale to begin at (phones begin below their maximum: the first seconds at full resolution were the slowest of the visit).
// downAfter: seconds the smoothed frame time must stay over `target` before a step down (0: at once). Phones, whose
// sharpener (below) wins the resolution back a resize at a time: one 50 ms frame from a landing tile lifts the average
// over the target and cost a step each time.
export function createAdaptiveResolution({max=1.5,min=.75,start=max,target=18,relax=13,step=.125,downCooldown=1.5,upAfter=6,retryAfter=30,downAfter=0}={}){
  let scale=Math.min(max,Math.max(min,start)),smoothed=16.7,wait=0,fastFor=0,clock=0,slowRun=0,cpu=0,slowFor=0;
  const failedAt=new Map(); // scale level -> time it was abandoned for being too slow
  const key=s=>s.toFixed(3);
  let locked=null; // capture mode: hold one fixed scale (no adaptive steps at all)
  return {
    get scale(){return locked??scale;},
    get locked(){return locked!==null;},
    get smoothed(){return smoothed;},
    get atMin(){return (locked??scale)<=min+1e-6;},
    get max(){return max;},
    // To a given scale (the sharpener below). True when the renderer must be resized.
    set(value){if(locked!==null)return false;const next=Math.min(max,Math.max(min,value));if(Math.abs(next-scale)<1e-6)return false;scale=next;wait=downCooldown;fastFor=0;smoothed=(target+relax)/2;return true;},
    // Straight to the lowest scale (a phone that could not hold 60 fps at this one: main.js). True when the renderer must be resized.
    drop(){if(locked!==null||scale<=min+1e-6)return false;failedAt.set(key(scale),clock);scale=min;wait=downCooldown;fastFor=0;smoothed=(target+relax)/2;return true;},
    // Lock to a fixed pixel ratio (video capture: no resolution steps mid-take). Returns true when the
    // renderer must be resized now; unlock() resumes adaptation from the max level.
    lock(value){const was=this.scale;locked=value;return value!==was;},
    unlock(){if(locked===null)return false;const was=locked;locked=null;scale=max;smoothed=(target+relax)/2;wait=downCooldown;fastFor=0;return scale!==was;},
    // cpuMs (optional): main-thread time of the frame (game code plus handing it to the GPU). When that is most of
    // the frame the CPU is the limit (draw calls on Windows): fewer pixels would only blur the picture, and each step
    // resizes the canvas (a hitch), so the resolution holds.
    get cpuBound(){return cpu>smoothed*.85;},
    update(frameMs,dt,cpuMs=0){
      if(locked!==null)return false;
      if(cpuMs>0&&cpuMs<1000)cpu=cpu?cpu+(cpuMs-cpu)*.08:cpuMs;
      // Tab switches, tile uploads and GC pauses are one-off spikes, not sustained load. But a run of slow
      // frames (a GPU that only manages 8-15 fps at this resolution) is load, and must count.
      if(!(frameMs>0)||frameMs>1000){slowRun=0;return false;}
      if(frameMs>Math.max(50,smoothed*3)){if(++slowRun<6)return false;smoothed=Math.max(smoothed,frameMs*.5);}else slowRun=0;
      clock+=dt;smoothed+=(frameMs-smoothed)*.08;wait=Math.max(0,wait-dt);
      fastFor=smoothed<relax?fastFor+dt:0;slowFor=smoothed>target?slowFor+dt:0;
      if(wait>0)return false;
      if(smoothed>target&&slowFor>=downAfter&&scale>min&&!(cpu>smoothed*.85)){
        failedAt.set(key(scale),clock);scale=Math.max(min,scale-step);
      }else if(fastFor>=upAfter&&scale<max){
        const next=Math.min(max,scale+step),failed=failedAt.get(key(next));
        if(failed!==undefined&&clock-failed<retryAfter)return false;
        scale=next;
      }else return false;
      wait=downCooldown;fastFor=0;slowFor=0;smoothed=(target+relax)/2;return true;
    }
  };
}

// Sharper when there is room for it.
// Under a frame cap (a phone's pacer, or plain vsync) no frame is ever shorter than the cap, so the governor above never
// sees one fast enough to climb back: a phone that gave its resolution up in its first heavy seconds stayed at x1.00 for
// the visit (Daniel's, 2026-12-16: a steady 60 fps with the processor at 9 ms of the 16.7, and 840 x 380 pixels
// stretched over a 2400 x 1080 screen). Whether the graphics chip has room cannot be read off a capped frame either, so
// this tries: once the rate has been held on time for `calmFor` seconds and the game's own code takes at most `cpuShare`
// of the frame, one `step` up. If frames then arrive late within `trialFor` seconds the step is taken back at once and
// the wait before the next try doubles (a minute ... ten); a step that holds is kept and the next is tried. A scale that
// proved too much twice is not tried again that visit.
// The resize itself is a long frame: lateness counts from `settle` seconds after it.
// update(dt,{calm,late,frames,cpu}) -> 'up' | 'down' (resize the renderer; start the lateness window afresh) |
// 'settled' (start the window afresh) | null. calm, late and frames are the pacer's (frame-pacer.js); cpu is the share
// of the frame interval the game's own code takes.
export function createSharpener(resolution,{step=.25,calmFor=10,trialFor=6,settle=.6,lateTol=.04,cpuShare=.75,retryEvery=60,retryMax=600,giveUpAfter=2}={}){
  let trial=0,settling=0,from=0,wait=0,retry=retryEvery,gained=false;
  const bad=new Map(),key=s=>s.toFixed(3); // scale -> times it proved too much: twice and it is not tried again this visit
  const fail=scale=>{bad.set(key(scale),(bad.get(key(scale))||0)+1);trial=settling=0;gained=false;retry=Math.min(retry*2,retryMax);wait=retry;};
  return {
    get trying(){return trial>0;},
    update(dt,{calm=0,late=0,frames=0,cpu=0}={}){
      wait=Math.max(0,wait-dt);
      if(trial>0){
        if(settling>0){settling-=dt;return settling<=0?'settled':null;}
        // plainly too much after a third of a second, or more than an odd hitch after a second and a half
        if(frames>=20&&late>.3||frames>=90&&late>lateTol){const tried=resolution.scale,back=resolution.set(from);fail(tried);return back?'down':null;}
        if((trial-=dt)<=0){trial=0;retry=retryEvery;wait=calmFor;}
        return null;
      }
      if(wait>0||resolution.locked||resolution.scale>=resolution.max-1e-6||calm<calmFor||cpu>cpuShare)return null;
      const next=Math.min(resolution.max,resolution.scale+step);if((bad.get(key(next))||0)>=giveUpAfter)return null;
      from=resolution.scale;if(!resolution.set(next))return null;
      trial=trialFor;settling=settle;gained=true;return 'up';
    },
    // The frame rate itself was stepped down (main.js gives the resolution up for it; call this first). If a step up
    // had been gained, the scale it reached counts as too much and the next try waits longer; a rate lost at the
    // resolution the visit began with (the first heavy seconds) costs no wait.
    // scale: the one that proved too much, when the resolution has been stepped down already (a computer: main.js).
    failed(scale=resolution.scale){if(gained||trial>0)fail(scale);else trial=settling=0;}
  };
}
