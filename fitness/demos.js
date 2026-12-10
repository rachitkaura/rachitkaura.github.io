/* Fitness OS — original animated exercise demonstrations.
   Geometric SVG figures drawn from scratch; no external assets. Joints are nested
   <g> groups so limbs stay connected while SMIL rotates them. Works offline. */
(function(){
 'use strict';
 const BODY='style="stroke:currentColor;stroke-width:6;stroke-linecap:round;stroke-linejoin:round;fill:none"';
 const WORK='style="stroke:var(--accent,#b9f26e);stroke-width:6;stroke-linecap:round;stroke-linejoin:round;fill:none"';
 const GEAR='style="stroke:rgba(255,255,255,.28);stroke-width:4;stroke-linecap:round;stroke-linejoin:round;fill:none"';
 const DOT='style="fill:var(--accent,#b9f26e);stroke:none"';
 const REP={kt:'0;0.38;0.52;1',ks:'.42 0 .58 1;0 0 1 1;.42 0 .58 1',dur:2.6};
 const SWING={kt:'0;0.5;1',ks:'.45 0 .55 1;.45 0 .55 1',dur:1.4};
 let still=false;

 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const L=(x1,y1,x2,y2,st)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" '+(st||BODY)+'/>';
 const C=(cx,cy,r,st)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" '+(st||BODY)+'/>';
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
 const mid=(a,b,pat)=>pat===SWING?a:a+(b-a)*.6;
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
  if(still)return '<g transform="translate('+dx*.6+' '+dy*.6+')">'+inner+'</g>';
  return '<g>'+anim('translate','0 0',dx+' '+dy,pat)+inner+'</g>';
 }
 const handle=C(0,0,4,DOT);
 const dumbbell=L(0,-6,0,6,WORK);

 /* Seated, side view, facing right. */
 function seated(o){
  o=o||{};const hx=o.hx||62,hy=108,sx=o.sx||64,sy=o.sy||66,hd=o.head||[sx+2,sy-16];
  return (o.back===false?'':L(o.bx1||50,o.by1||58,o.bx2||50,112,GEAR))+L(40,116,90,116,GEAR)+L(64,116,64,142,GEAR)+
   L(hx,hy,94,hy+2)+L(94,hy+2,98,140)+L(98,140,110,140)+(o.torso===false?'':L(hx,hy,sx,sy)+C(hd[0],hd[1],10));
 }
 /* Standing, side view, facing right. */
 function standSide(){return L(76,98,76,120)+L(76,120,76,142)+L(76,142,88,142)+L(76,98,78,56)+C(80,41,10)+L(40,144,130,144,GEAR)}
 /* Standing, front view. */
 function front(seat){
  return (seat?L(56,112,104,112,GEAR):'')+L(80,62,80,100)+C(80,46,10)+L(66,62,94,62)+L(72,100,88,100)+
   (seat?L(72,100,68,112)+L(68,112,68,140)+L(88,100,92,112)+L(92,112,92,140):L(72,100,70,142)+L(88,100,90,142))+L(44,144,116,144,GEAR);
 }
 const machine=L(128,20,128,142,GEAR)+L(118,142,138,142,GEAR);

 const draw={
  'press':()=>seated()+machine+limb(64,68,24,140,0,24,-140,0,WORK,REP,handle),
  'incline-press':()=>seated({sx:54,sy:68,head:[49,54],back:true,bx1:38,by1:62,bx2:56})+L(38,62,56,112,GEAR)+
   limb(54,70,24,125,-35,24,-160,0,WORK,REP,handle),
  'row':()=>seated({sx:72,sy:66,head:[78,52],back:false})+L(88,62,92,100,'style="stroke:rgba(255,255,255,.28);stroke-width:9;stroke-linecap:round"')+machine+
   limb(72,68,24,28,165,24,0,-150,WORK,REP,handle),
  'pulldown':()=>seated()+L(36,12,124,12,GEAR)+C(70,14,4,GEAR)+L(90,98,104,98,GEAR)+
   limb(64,68,24,-75,110,24,-10,-170,WORK,REP,handle),
  'curl':()=>seated()+limb(64,68,24,95,95,24,0,-135,WORK,REP,dumbbell),
  'triceps':()=>standSide()+C(106,16,5,GEAR)+L(106,21,106,40,GEAR)+limb(78,58,24,100,100,24,-120,-6,WORK,REP,L(0,-5,0,5,WORK)),
  'lateral-raise':()=>front(false)+limb(66,62,22,100,172,20,-8,-8,WORK,REP,dumbbell)+limb(94,62,22,80,8,20,8,8,WORK,REP,dumbbell),
  'reverse-fly':()=>front(true)+fly(64,false),
  'pull-apart':()=>front(false)+fly(64,true),
  'walk':()=>{
   const legs=limb(78,92,25,115,65,24,25,5,BODY,SWING)+limb(78,92,25,65,115,24,5,25,WORK,SWING);
   const arms=limb(80,58,20,110,70,18,-25,-25,BODY,SWING)+limb(80,58,20,70,110,18,-25,-25,BODY,SWING);
   return L(30,142,136,142,GEAR)+arms+L(78,92,80,54)+C(82,39,10)+legs;
  },
  'chin-tuck':()=>seated({torso:false})+L(62,108,64,66)+shift(-6,0,L(64,66,66,58,WORK)+C(68,46,10,WORK)),
  'thoracic':()=>seated({torso:false,bx1:50,by1:86})+L(62,108,62,88)+
   pivot(62,88,0,-14,L(62,88,64,64)+C(66,49,10)+L(64,66,80,58,WORK)+L(80,58,62,44,WORK)),
  'wall-slide':()=>'<rect x="36" y="18" width="88" height="124" rx="6" '+GEAR+'/>'+front(false)+
   limb(66,62,20,160,225,22,110,0,WORK)+limb(94,62,20,20,-45,22,-110,0,WORK),
  'pec-stretch':()=>L(52,16,52,144,GEAR)+L(30,144,130,144,GEAR)+
   pivot(78,142,0,7,standSide().replace(/<line[^>]*y1="144"[^>]*\/>/,'')+limb(78,58,24,180,172,22,90,98,WORK)),
  'bird-dog':()=>L(20,136,150,136,GEAR)+L(54,96,100,96)+C(40,90,9)+L(54,96,54,134)+L(100,96,100,134)+L(100,134,124,134)+
   limb(54,96,38,95,185,0,0,0,WORK)+limb(100,96,38,92,0,24,-92,0,WORK),
  'side-plank':()=>L(16,136,150,136,GEAR)+L(118,132,142,132)+L(52,132,28,132)+
   pivot(118,132,-5,4,L(118,132,86,118,WORK)+L(86,118,54,102,WORK)+C(42,94,9)+L(54,102,52,132)),
  'curl-up':()=>L(16,138,150,138,GEAR)+L(100,128,146,128)+L(100,128,120,104)+L(120,104,134,128)+L(72,128,100,128)+
   L(52,131,86,133)+pivot(72,128,0,12,L(72,128,46,128,WORK)+C(34,124,9,WORK)),
  'back-reset':()=>L(16,138,150,138,GEAR)+C(30,124,9)+L(42,128,96,128)+L(96,128,116,100)+L(116,100,132,134)+L(132,134,142,134)+L(48,128,70,120)+L(70,120,84,126)+
   (still?P('M56 127 Q72 113 90 127',WORK):'<path d="M56 127 Q72 121 90 127" '+WORK+'><animate attributeName="d" values="M56 127 Q72 121 90 127;M56 127 Q72 109 90 127;M56 127 Q72 121 90 127" dur="4.5s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.45;1" keySplines=".45 0 .55 1;.45 0 .55 1"/></path>'),
  'generic':()=>front(false)+limb(66,62,22,110,215,20,-10,0,WORK)+limb(94,62,22,70,-35,20,10,0,WORK)
 };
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
  if(/biceps|\bcurl\b/i.test(n))return 'curl';
  for(const [re,k] of rules)if(re.test(n))return k;
  return 'generic';
 }
 function reducedMotion(){try{return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}}
 function svg(name,opts){
  opts=opts||{};
  const kind=draw[name]?name:kindFor(name);
  still=opts.still===true||reducedMotion();
  let body='';
  try{body=draw[kind]()}finally{still=false}
  const size=Number(opts.size)>0?Number(opts.size):160,label=esc((opts.label||name||kind)+' demonstration');
  return '<svg class="demo-svg demo-'+kind+'" viewBox="0 0 160 160" width="'+size+'" height="'+size+'" role="img" aria-label="'+label+'" focusable="false" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
 }
 function pauseAll(root){
  (root||document).querySelectorAll('svg').forEach(s=>{try{s.pauseAnimations()}catch(e){}});
 }
 function resumeAll(root){
  if(reducedMotion())return;
  (root||document).querySelectorAll('svg').forEach(s=>{try{s.unpauseAnimations()}catch(e){}});
 }
 window.FitnessDemos={svg,kindFor,kinds:Object.keys(draw),pauseAll,resumeAll};
})();
