/* Fitness OS — original animated exercise demonstrations.
   Geometric SVG figures drawn from scratch; no external assets. Joints are nested
   <g> groups so limbs stay connected while SMIL rotates them. Works offline.
   v2: volumetric figure (thicker torso, solid head), glowing gradient on the
   working limb, a soft floor shadow, a faint ghost of the end position so the
   range of motion reads at a glance, and an optional tempo strip (work, hold,
   return with breathing cue) that runs on the same SMIL clock as the figure. */
(function(){
 'use strict';
 const BODY='style="stroke:currentColor;stroke-width:7.5;stroke-linecap:round;stroke-linejoin:round;fill:none"';
 const TORSO='style="stroke:currentColor;stroke-width:11;stroke-linecap:round;stroke-linejoin:round;fill:none"';
 const GEAR='style="stroke:rgba(255,255,255,.24);stroke-width:4.5;stroke-linecap:round;stroke-linejoin:round;fill:none"';
 let uid='d0',seq=0;
 /* Working limb: accent gradient + glow. Ids are unique per SVG so a hidden screen never breaks a reference. */
 let WORK='',DOT='';
 function setIds(id){
  uid=id;
  WORK='style="stroke:url(#'+id+'w);stroke-width:7.5;stroke-linecap:round;stroke-linejoin:round;fill:none" filter="url(#'+id+'g)"';
  DOT='style="fill:var(--accent-2,#5fe1c1);stroke:none"';
 }
 setIds(uid);
 const REP={kt:'0;0.38;0.52;1',ks:'.42 0 .58 1;0 0 1 1;.42 0 .58 1',dur:2.6};
 const SWING={kt:'0;0.5;1',ks:'.45 0 .55 1;.45 0 .55 1',dur:1.4};
 let still=false,poseK=.6; // still frames show 60% of the range; the ghost shows the end position

 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const L=(x1,y1,x2,y2,st)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" '+(st||BODY)+'/>';
 const C=(cx,cy,r,st)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" '+(st||BODY)+'/>';
 /* Head: solid with a soft highlight instead of an outline ring. */
 const H=(cx,cy,work)=>'<circle cx="'+cx+'" cy="'+cy+'" r="10.5" style="fill:'+(work?'url(#'+uid+'w)':'currentColor')+';stroke:none"/><circle cx="'+(cx-3)+'" cy="'+(cy-3.5)+'" r="3.6" style="fill:#fff;opacity:.35;stroke:none"/>';
 const P=(d,st)=>'<path d="'+d+'" '+(st||BODY)+'/>';

 /* Animation helpers. pattern REP = a→b, hold, b→a. SWING = a→b→a. */
 function anim(type,from,to,pat){
  const p=pat||REP,vals=p===SWING?[from,to,from]:[from,to,to,from];
  return '<animateTransform attributeName="transform" type="'+type+'" values="'+vals.join(';')+'" dur="'+p.dur+'s" repeatCount="indefinite" calcMode="spline" keyTimes="'+p.kt+'" keySplines="'+p.ks+'"/>';
 }
 function attrAnim(attr,from,to,pat){
  const p=pat||REP,vals=p===SWING?[from,to,from]:[from,to,to,from];
  return '<animate attributeName="'+attr+'" values="'+vals.join(';')+'" dur="'+p.dur+'s" repeatCount="indefinite" calcMode="spline" keyTimes="'+p.kt+'" keySplines="'+p.ks+'"/>';
 }
 const mid=(a,b,pat)=>pat===SWING?a:a+(b-a)*poseK;
 /* Rotating group around the local origin. */
 function R(a,b,inner,pat){
  if(a===b||still)return '<g transform="rotate('+(a===b?a:mid(a,b,pat))+')">'+inner+'</g>';
  return '<g>'+anim('rotate',a,b,pat)+inner+'</g>';
 }
 /* Two-segment limb from joint (x,y): upper rotates a1→b1 (absolute), lower a2→b2 (relative). */
 function limb(x,y,len1,a1,b1,len2,a2,b2,st,pat,tip){
  const lower=len2?R(a2,b2,L(0,0,len2,0,st)+(tip?'<g transform="translate('+len2+' 0)">'+tip+'</g>':''),pat):'';
  const upper=R(a1,b1,L(0,0,len1,0,st)+'<g transform="translate('+len1+' 0)">'+(len2?lower:(tip||''))+'</g>',pat);
  return '<g transform="translate('+x+' '+y+')">'+upper+'</g>';
 }
 /* Pivot group: rotate inner around (x,y). Inner drawn in absolute coords. */
 function pivot(x,y,a,b,inner,pat){
  return '<g transform="translate('+x+' '+y+')">'+R(a,b,'<g transform="translate('+(-x)+' '+(-y)+')">'+inner+'</g>',pat)+'</g>';
 }
 function shift(dx,dy,inner,pat){
  if(still)return '<g transform="translate('+dx*poseK+' '+dy*poseK+')">'+inner+'</g>';
  return '<g>'+anim('translate','0 0',dx+' '+dy,pat)+inner+'</g>';
 }
 const handle=()=>'<circle cx="0" cy="0" r="4.5" '+DOT+'/>';
 const dumbbell=()=>'<rect x="-3.5" y="-8" width="7" height="16" rx="3" '+DOT+'/>';

 /* Seated, side view, facing right. */
 function seated(o){
  o=o||{};const hx=o.hx||62,hy=108,sx=o.sx||64,sy=o.sy||66,hd=o.head||[sx+2,sy-16];
  return (o.back===false?'':L(o.bx1||50,o.by1||58,o.bx2||50,112,GEAR))+L(40,116,90,116,GEAR)+L(64,116,64,142,GEAR)+
   L(hx,hy,94,hy+2)+L(94,hy+2,98,140)+L(98,140,110,140)+(o.torso===false?'':L(hx,hy,sx,sy,TORSO)+H(hd[0],hd[1]));
 }
 /* Standing, side view, facing right. */
 function standSide(){return L(76,98,76,120)+L(76,120,76,142)+L(76,142,88,142)+L(76,98,78,56,TORSO)+H(80,41)+L(40,144,130,144,GEAR)}
 /* Standing, front view. */
 function front(seat){
  return (seat?L(56,112,104,112,GEAR):'')+L(80,62,80,100,TORSO)+H(80,45)+L(66,62,94,62)+L(72,100,88,100)+
   (seat?L(72,100,68,112)+L(68,112,68,140)+L(88,100,92,112)+L(92,112,92,140):L(72,100,70,142)+L(88,100,90,142))+L(44,144,116,144,GEAR);
 }
 const machine=L(128,20,128,142,GEAR)+L(118,142,138,142,GEAR);

 const draw={
  'press':()=>seated()+machine+limb(64,68,24,140,0,24,-140,0,WORK,REP,handle()),
  'incline-press':()=>seated({sx:54,sy:68,head:[49,54],back:true,bx1:38,by1:62,bx2:56})+L(38,62,56,112,GEAR)+
   limb(54,70,24,125,-35,24,-160,0,WORK,REP,handle()),
  'row':()=>seated({sx:72,sy:66,head:[78,52],back:false})+L(88,62,92,100,'style="stroke:rgba(255,255,255,.28);stroke-width:9;stroke-linecap:round"')+machine+
   limb(72,68,24,28,165,24,0,-150,WORK,REP,handle()),
  'pulldown':()=>seated()+L(36,12,124,12,GEAR)+C(70,14,4,GEAR)+L(90,98,104,98,GEAR)+
   limb(64,68,24,-75,110,24,-10,-170,WORK,REP,handle()),
  'curl':()=>seated()+limb(64,68,24,95,95,24,0,-135,WORK,REP,dumbbell()),
  'triceps':()=>standSide()+C(106,16,5,GEAR)+L(106,21,106,40,GEAR)+limb(78,58,24,100,100,24,-120,-6,WORK,REP,L(0,-5,0,5,WORK)),
  'lateral-raise':()=>front(false)+limb(66,62,22,100,172,20,-8,-8,WORK,REP,dumbbell())+limb(94,62,22,80,8,20,8,8,WORK,REP,dumbbell()),
  'reverse-fly':()=>front(true)+fly(64,false),
  'pull-apart':()=>front(false)+fly(64,true),
  'walk':()=>{
   const legs=limb(78,92,25,115,65,24,25,5,BODY,SWING)+limb(78,92,25,65,115,24,5,25,WORK,SWING);
   const arms=limb(80,58,20,110,70,18,-25,-25,BODY,SWING)+limb(80,58,20,70,110,18,-25,-25,BODY,SWING);
   return L(30,142,136,142,GEAR)+arms+L(78,92,80,54,TORSO)+H(82,39)+legs;
  },
  'chin-tuck':()=>seated({torso:false})+L(62,108,64,66,TORSO)+shift(-6,0,L(64,66,66,58,WORK)+H(68,46,true)),
  'thoracic':()=>seated({torso:false,bx1:50,by1:86})+L(62,108,62,88,TORSO)+
   pivot(62,88,0,-14,L(62,88,64,64,TORSO)+H(66,49)+L(64,66,80,58,WORK)+L(80,58,62,44,WORK)),
  'wall-slide':()=>'<rect x="36" y="18" width="88" height="124" rx="6" '+GEAR+'/>'+front(false)+
   limb(66,62,20,160,225,22,110,0,WORK)+limb(94,62,20,20,-45,22,-110,0,WORK),
  'pec-stretch':()=>L(52,16,52,144,GEAR)+L(30,144,130,144,GEAR)+
   pivot(78,142,0,7,standSide().replace(/<line[^>]*y1="144"[^>]*\/>/,'')+limb(78,58,24,180,172,22,90,98,WORK)),
  /* Sized so the full reach (arm forward, leg back) stays inside the 160 box: tips at x 15 and 145. */
  'bird-dog':()=>L(14,136,150,136,GEAR)+L(49,96,89,96,TORSO)+H(37,82)+L(49,96,49,134)+L(89,96,89,134)+L(89,134,111,134)+
   limb(49,96,34,95,185,0,0,0,WORK)+limb(89,96,34,92,0,22,-92,0,WORK),
  'side-plank':()=>L(16,136,150,136,GEAR)+L(118,132,142,132)+L(52,132,28,132)+
   pivot(118,132,-5,4,L(118,132,86,118,WORK)+L(86,118,54,102,WORK)+H(42,94)+L(54,102,52,132)),
  'curl-up':()=>L(16,138,150,138,GEAR)+L(100,128,146,128)+L(100,128,120,104)+L(120,104,134,128)+L(72,128,100,128)+
   L(52,131,86,133)+pivot(72,128,0,12,L(72,128,46,128,WORK)+H(34,124,true)),
  'back-reset':()=>L(16,138,150,138,GEAR)+H(30,124)+L(42,128,96,128,TORSO)+L(96,128,116,100)+L(116,100,132,134)+L(132,134,142,134)+L(48,128,70,120)+L(70,120,84,126)+
   (still?P('M56 127 Q72 113 90 127',WORK):'<path d="M56 127 Q72 121 90 127" '+WORK+'><animate attributeName="d" values="M56 127 Q72 121 90 127;M56 127 Q72 109 90 127;M56 127 Q72 121 90 127" dur="4.5s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.45;1" keySplines=".45 0 .55 1;.45 0 .55 1"/></path>'),
  /* Legs (machines). Leg press: reclined, partial hip-friendly range; the platform rides with the feet. */
  'leg-press':()=>L(26,70,52,120,GEAR)+L(40,124,78,124,GEAR)+L(58,124,58,142,GEAR)+L(88,100,134,74,GEAR)+
   shift(14.5,-8,L(90,80,102,100,'style="stroke:rgba(255,255,255,.4);stroke-width:5;stroke-linecap:round"'))+
   L(58,112,36,78,TORSO)+H(30,64)+L(40,84,58,104)+
   limb(58,112,28,-75,-30,28,90,0,WORK),
  /* Seated leg curl: ankle pad behind the heels, knee bends to ~90°. */
  'leg-curl':()=>legSeat()+L(70,98,100,98,GEAR)+limb(96,110,30,-4,92,0,0,0,WORK,REP,C(0,7,4.5,GEAR)),
  /* Seated leg extension: pad on the front of the shins, knee straightens. */
  'leg-extension':()=>legSeat()+limb(96,110,30,92,4,0,0,0,WORK,REP,C(0,-7,4.5,GEAR)),
  /* Seated calf raise: pad on the knees, balls of the feet on a block; heels rise around the toes. */
  'calf-raise':()=>legSeat()+L(104,146,124,146,GEAR)+L(84,102,104,102,GEAR)+
   pivot(116,142,0,-16,L(96,110,98,140,WORK)+L(98,140,116,142,WORK)),
  /* Seated hip abduction, front view: knees open outward against the pads. */
  'hip-abduction':()=>L(56,112,104,112,GEAR)+L(80,62,80,100,TORSO)+H(80,45)+L(66,62,94,62)+L(66,62,62,96)+L(94,62,98,96)+L(72,100,88,100)+L(44,144,116,144,GEAR)+
   pivot(72,100,0,16,L(72,100,66,116,WORK)+L(66,116,66,140,WORK)+L(60,108,60,122,GEAR))+
   pivot(88,100,0,-16,L(88,100,94,116,WORK)+L(94,116,94,140,WORK)+L(100,108,100,122,GEAR)),
  'generic':()=>front(false)+limb(66,62,22,110,215,20,-10,0,WORK)+limb(94,62,22,70,-35,20,10,0,WORK)
 };
 /* Seated on a leg machine, side view: torso, arms on the handles, thigh to the knee at (96,110). */
 function legSeat(){return L(50,58,50,112,GEAR)+L(40,116,100,116,GEAR)+L(64,116,64,142,GEAR)+L(62,108,64,66,TORSO)+H(66,50)+L(64,70,68,96)+L(68,96,80,104)+L(62,108,96,110)}
 /* Front-view horizontal arms that swing toward/away from the viewer (scaled). */
 function fly(y,band){
  const s0=.22,len=44,lx=66,rx=94;
  const arm=(x,rot)=>{
   const inner=L(0,0,len,0,WORK)+C(len,0,3,DOT);
   const sc=still?'<g transform="scale('+mid(s0,1)+' 1)">'+inner+'</g>':'<g>'+anim('scale',s0+' 1','1 1')+inner+'</g>';
   return '<g transform="translate('+x+' '+y+') rotate('+rot+')">'+sc+'</g>';
  };
  let b='';
  if(band){
   const bs='style="stroke:var(--accent,#b9f26e);stroke-width:2.5;stroke-opacity:.7"';
   const a1=lx-len*s0,a2=lx-len,b1=rx+len*s0,b2=rx+len;
   b=still?L(lx-len*mid(s0,1),y,rx+len*mid(s0,1),y,bs):'<line y1="'+y+'" y2="'+y+'" x1="'+a1+'" x2="'+b1+'" '+bs+'>'+attrAnim('x1',a1,a2)+attrAnim('x2',b1,b2)+'</line>';
  }
  return b+arm(lx,180)+arm(rx,0);
 }

 const rules=[
  [/incline/i,'incline-press'],[/(chest )?press/i,'press'],[/row/i,'row'],[/pulldown|pull-down/i,'pulldown'],
  [/lateral raise/i,'lateral-raise'],[/triceps|pushdown/i,'triceps'],
  [/reverse pec|rear delt|reverse fly/i,'reverse-fly'],[/pull-apart/i,'pull-apart'],[/conditioning|walk|cycle|cardio/i,'walk'],
  [/chin tuck/i,'chin-tuck'],[/thoracic/i,'thoracic'],[/wall slide/i,'wall-slide'],[/pec stretch|doorway/i,'pec-stretch'],
  [/bird dog/i,'bird-dog'],[/side plank/i,'side-plank'],[/back reset|lower-back|breath/i,'back-reset']
 ];
 function kindFor(name){
  const n=String(name||'');
  if(/curl-up/i.test(n))return 'curl-up';
  if(/leg press/i.test(n))return 'leg-press';
  if(/calf/i.test(n))return 'calf-raise';
  if(/leg curl|hamstring curl/i.test(n))return 'leg-curl';
  if(/leg extension/i.test(n))return 'leg-extension';
  if(/hip abduction|abductor/i.test(n))return 'hip-abduction';
  if(/biceps|\bcurl\b/i.test(n))return 'curl';
  for(const [re,k] of rules)if(re.test(n))return k;
  return 'generic';
 }
 function reducedMotion(){try{return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}}
 /* Tempo strip: what the working limb is doing, with a breathing cue. Same 2.6 s REP clock as the figure. */
 const VERB={'press':'Press','incline-press':'Press','row':'Pull','pulldown':'Pull down','curl':'Curl','triceps':'Extend','lateral-raise':'Raise',
  'reverse-fly':'Open','pull-apart':'Pull apart','chin-tuck':'Tuck','thoracic':'Extend','wall-slide':'Slide up','pec-stretch':'Lean in',
  'bird-dog':'Reach','side-plank':'Lift','curl-up':'Lift','leg-press':'Press','leg-curl':'Curl','leg-extension':'Extend','hip-abduction':'Open','calf-raise':'Rise','generic':'Move'};
 const NO_GHOST={walk:1,'back-reset':1};
 function tempoStrip(kind){
  const verb=VERB[kind];if(!verb)return '';
  const y=168,txt=(t,vals)=>'<text x="80" y="'+y+'" text-anchor="middle" style="fill:var(--text-2,#b6c3ce);font:700 8.5px system-ui,sans-serif;letter-spacing:.06em"'+(vals?' opacity="'+vals.split(';')[0]+'"':'')+'>'+esc(t)+
   (vals?'<animate attributeName="opacity" values="'+vals+'" keyTimes="0;'+REP.kt.split(';')[1]+';'+REP.kt.split(';')[2]+'" dur="'+REP.dur+'s" repeatCount="indefinite" calcMode="discrete"/>':'')+'</text>';
  const bar='<rect x="36" y="152" width="88" height="3" rx="1.5" style="fill:rgba(255,255,255,.08)"/>';
  if(still)return bar+txt(verb.toUpperCase()+' · HOLD · RETURN');
  const fill='<rect x="36" y="152" width="0" height="3" rx="1.5" style="fill:url(#'+uid+'w)"><animate attributeName="width" values="0;88;88;0" keyTimes="'+REP.kt+'" keySplines="'+REP.ks+'" calcMode="spline" dur="'+REP.dur+'s" repeatCount="indefinite"/></rect>';
  return bar+fill+txt(verb.toUpperCase()+' · BREATHE OUT','1;0;0')+txt('HOLD','0;1;0')+txt('RETURN SLOWLY · BREATHE IN','0;0;1');
 }
 function defs(){
  return '<defs><linearGradient id="'+uid+'w" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="160" y2="160"><stop offset="0" stop-color="var(--accent,#b9f26e)" style="stop-color:var(--accent,#b9f26e)"/><stop offset="1" stop-color="#5fe1c1" style="stop-color:var(--accent-2,#5fe1c1)"/></linearGradient>'+
   '<filter id="'+uid+'g" filterUnits="userSpaceOnUse" x="-400" y="-400" width="960" height="960"><feGaussianBlur in="SourceGraphic" stdDeviation="2.4" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .55 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>'+
   '<radialGradient id="'+uid+'s"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>';
 }
 function svg(name,opts){
  opts=opts||{};
  const kind=draw[name]?name:kindFor(name);
  const wasStill=opts.still===true||reducedMotion(),mini=Number(opts.size)>0&&Number(opts.size)<64;
  setIds('fd'+(++seq).toString(36));
  let body='',ghost='',tempo='';
  try{
   still=wasStill;poseK=.6;body=draw[kind]();
   if(!mini&&!NO_GHOST[kind]){still=true;poseK=1;ghost='<g opacity=".14" aria-hidden="true">'+draw[kind]()+'</g>'}
   still=wasStill;poseK=.6;
   if(opts.tempo&&!mini)tempo=tempoStrip(kind);
  }finally{still=false;poseK=.6}
  const size=Number(opts.size)>0?Number(opts.size):160,label=esc((opts.label||name||kind)+' demonstration'),vh=tempo?176:160;
  const shadow=mini?'':'<ellipse cx="80" cy="145" rx="56" ry="7" style="fill:url(#'+uid+'s);stroke:none"/>';
  return '<svg class="demo-svg demo-'+kind+(tempo?' tempo':'')+'" viewBox="0 0 160 '+vh+'" width="'+size+'" height="'+Math.round(size*vh/160)+'" role="img" aria-label="'+label+'" focusable="false" xmlns="http://www.w3.org/2000/svg">'+defs()+shadow+ghost+body+tempo+'</svg>';
 }
 /* Battery governor. SMIL demos redraw every frame, which kept the CPU busy while the
    app sat idle. A demo now plays a few reps when it scrolls into view, then rests on
    its start pose. Tap it (or its card stage) to replay. Off-screen and background
    tabs are always paused. */
 const PLAY_MS=3*REP.dur*1000+300,timers=new WeakMap(),seen=new WeakSet();
 const isDemo=el=>el&&el.classList&&el.classList.contains('demo-svg');
 const holder=el=>el.closest('.ex-stage,.guide-stage,.posture-demo,.next-thumb,#nextThumb')||el.parentElement;
 function rest(el){clearTimeout(timers.get(el));timers.delete(el);try{el.pauseAnimations();el.setCurrentTime(0)}catch(e){}const h=holder(el);if(h)h.classList.add('demo-idle')}
 function play(el){
  if(!isDemo(el)||reducedMotion()||(hasDoc&&document.hidden))return;
  clearTimeout(timers.get(el));try{el.setCurrentTime(0);el.unpauseAnimations()}catch(e){}
  const h=holder(el);if(h)h.classList.remove('demo-idle');
  timers.set(el,setTimeout(()=>rest(el),PLAY_MS));
 }
 const hasDoc=typeof document!=='undefined';
 const io=hasDoc&&window.IntersectionObserver?new IntersectionObserver(es=>es.forEach(en=>{en.isIntersecting&&en.intersectionRatio>=.5?play(en.target):rest(en.target)}),{threshold:[0,.5]}):null;
 function track(root){
  if(!root||!root.querySelectorAll)return;
  const list=isDemo(root)?[root]:root.querySelectorAll('svg.demo-svg');
  list.forEach(el=>{if(seen.has(el))return;seen.add(el);if(io){try{el.pauseAnimations()}catch(e){}io.observe(el)}});
 }
 if(hasDoc&&window.MutationObserver){
  const mo=new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1)track(n)});
  const start=()=>{mo.observe(document.body,{childList:true,subtree:true});track(document.body)};
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
 }
 if(hasDoc)document.addEventListener('visibilitychange',()=>{if(document.hidden)document.querySelectorAll('svg.demo-svg').forEach(rest)});
 if(hasDoc)document.addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;if(t.closest('button,input,select,textarea,a'))return;const h=t.closest('.ex-stage,.guide-stage,.posture-demo,#nextThumb');const el=h?h.querySelector('svg.demo-svg'):(t.closest('svg.demo-svg'));if(el)play(el)});
 function pauseAll(root){
  (root||document).querySelectorAll('svg').forEach(s=>{if(isDemo(s))rest(s);else try{s.pauseAnimations()}catch(e){}});
 }
 function resumeAll(root){
  if(reducedMotion())return;
  track(root||document.body);
  (root||document).querySelectorAll('svg.demo-svg').forEach(el=>{const r=el.getBoundingClientRect();if(r.width&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth)play(el)});
 }
 window.FitnessDemos={svg,kindFor,kinds:Object.keys(draw),pauseAll,resumeAll,play,rest};
})();
