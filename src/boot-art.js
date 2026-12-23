// Title art on the loading screen (Daniel's generated GTA-style illustrations, public/art/). Full screen behind
// the welcome card while the city loads, slow crossfade between pictures. It steps aside once the player
// flips through starting points (the 3D preview of the picked place shows instead) and is gone in play.
import './boot-art.css';
const SETS={today:['title-1','title-2','title-3','title-4'],1760:['period-1','period-2','period-3','period-4','title-4']}; // title-logo (still in public/art) is left out: the welcome card already carries the logo
export function installBootArt(doc=document){
 if(typeof window==='undefined')return;
 const q=new URLSearchParams(location.search),city=q.get('city')||'';let era=/1760/.test(city)?'1760':'today';
 try{const j=JSON.parse(sessionStorage.getItem('era-jump')||'null');if(j?.to)era=/1760/.test(j.to)?'1760':'today';}catch{}
 // index.html already made the element and started the first picture with the page (LCP); take it over.
 const pre=doc.getElementById('boot-art');if(pre?.dataset.era)era=pre.dataset.era;
 const list=SETS[era],root=pre||doc.createElement('div');if(!pre){root.id='boot-art';root.dataset.era=era;root.setAttribute('aria-hidden','true');}
 const layers=pre?[...pre.querySelectorAll('.boot-art-layer')]:[0,1].map(()=>{const d=doc.createElement('div');d.className='boot-art-layer';root.append(d);return d;});
 if(!pre)doc.querySelector('#app')?.prepend(root);
 // An upright phone shows the same 16:9 picture, six tenths of the screen high, cut to its subject: FOCUS is where
 // across the picture (per cent, as background-position-x) that cut lies (boot-art.css). The pictures drawn tall for
 // phones (<name>-portrait.webp) are no longer used: each was the wide picture with a painted reflection under it, and
 // the figure ended at the seam (Daniel, 2026-12-23: "opening image looks cut off").
 const FOCUS={'title-1':17,'title-2':17,'title-3':33,'title-4':33,'period-1':53,'period-2':28,'period-3':16,'period-4':36};
 let i=pre?(+pre.dataset.i||0):Math.floor(Math.random()*list.length),front=0,first=!pre;
 const show=n=>{const id=list[n%list.length],img=new Image(),src=`/art/${id}.webp`;img.onload=()=>{const back=layers[1-front];back.style.backgroundImage=`url(${src})`;back.style.setProperty('--art',`url(${src})`);back.style.setProperty('--focus',`${FOCUS[id]??50}%`);back.dataset.fit='wide';if(first){back.style.transition='none';first=false;requestAnimationFrame(()=>requestAnimationFrame(()=>back.style.transition=''));} /* the first picture is there at once (a busy start-up thread used to hold its fade) */back.classList.add('on');layers[front].classList.remove('on');front=1-front;};img.src=src;};
 if(!pre)show(i);const timer=setInterval(()=>{if(!doc.body.classList.contains('booting')){clearInterval(timer);return;}if(list.length>1)show(++i);},6500);
 for(const id of ['start-prev','start-next'])doc.getElementById(id)?.addEventListener('click',()=>root.classList.add('aside'));
}
