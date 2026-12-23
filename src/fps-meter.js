// Small FPS meter (P): frames per second, frame time and draw calls.
export function createFpsMeter(renderer,extra=()=>''){ // extra(): more status after the numbers (pixel ratio, quality level, shadows)
 const el=document.createElement('div');el.id='fps-meter';el.hidden=true;
 el.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:60;padding:4px 10px;border-radius:6px;background:rgba(10,14,18,.72);color:#e9f3ea;font:600 12px/1.3 ui-monospace,Menlo,monospace;pointer-events:none;width:max-content;max-width:calc(100vw - 16px);box-sizing:border-box;text-align:center'; /* wraps on an upright phone (one line there ran off both sides) */
 document.body.appendChild(el);
 let frames=0,acc=0,worst=0;
 // gpu: the graphics chip's own time for a frame (ms), where the browser gives it (EXT_disjoint_timer_query_webgl2;
 // not every phone does): one query around a whole frame's drawing (begin/end, main.js), read back a few frames later.
 // Next to cpu and the frame time it says which of the two a slow frame is waiting for. Only while the meter shows.
 const gl=renderer.getContext?.(),timer=gl?.getExtension?.('EXT_disjoint_timer_query_webgl2')||null;let query=null,open=false,gpu=0;
 const poll=()=>{if(!query||open)return;try{if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return;const ns=gl.getQueryParameter(query,gl.QUERY_RESULT),ok=!gl.getParameter(timer.GPU_DISJOINT_EXT);gl.deleteQuery(query);query=null;if(ok&&ns>0){const ms=ns/1e6;gpu=gpu?gpu+(ms-gpu)*.2:ms;}}catch{query=null;}};
 try{el.hidden=localStorage.getItem('fps-meter')!=='1'&&!/[?&]fps\b/.test(location.search);}catch{} // ?fps: phones have no key to toggle it
 return {
  toggle(){el.hidden=!el.hidden;try{localStorage.setItem('fps-meter',el.hidden?'0':'1');}catch{}return !el.hidden;},
  get visible(){return !el.hidden;},
  begin(){if(el.hidden||!timer)return;poll();if(query)return;try{query=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,query);open=true;}catch{query=null;open=false;}},
  end(){if(!open)return;open=false;try{gl.endQuery(timer.TIME_ELAPSED_EXT);}catch{query=null;}},
  tick(ms){if(el.hidden||!ms)return;frames++;acc+=ms;worst=Math.max(worst,ms);if(acc<500)return;
   const i=renderer.info.render;el.textContent=`${Math.round(frames*1000/acc)} FPS · ${(acc/frames).toFixed(1)} ms (worst ${worst.toFixed(0)}) · ${i.calls} draws · ${(i.triangles/1e6).toFixed(2)}M tris${gpu?` · gpu ${gpu.toFixed(1)}`:''}${extra()}`;frames=0;acc=0;worst=0;}
 };
}
