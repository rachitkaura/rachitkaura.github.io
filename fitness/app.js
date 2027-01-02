/* =====================================================================
   FITNESS OS · ARISE v8 app shell
   Builds the one-screen UI on top of the existing data layer (db, persist,
   templates, nutritionPlan, toggleMeal, saveDaily...). Storage keys and
   record formats are unchanged, so backups, sync and ARISE XP keep working.
   ===================================================================== */
(function(){
 'use strict';
 const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const calm=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 const N=v=>{if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)?n:null};
 const fmt=(n,d=0)=>n==null||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString(undefined,{maximumFractionDigits:d});
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const addDays=(dateStr,n)=>{const d=new Date(dateStr+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)};
 const dayIdx=(dateStr)=>{const d=dateStr?new Date(dateStr+'T12:00:00'):new Date();return (d.getDay()+6)%7};
 const T=()=>today();
 const ls={
  get(k,f){try{const v=localStorage.getItem(k);return v==null?f:JSON.parse(v)}catch(e){return f}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},
  str(k){try{return localStorage.getItem(k)||''}catch(e){return ''}},
  setStr(k,v){try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch(e){}}
 };
 const ICON={
  home:'M3 11.5 12 4l9 7.5M5.5 10v9.5a.5.5 0 0 0 .5.5h4v-5.5h4V20h4a.5.5 0 0 0 .5-.5V10',
  train:'M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11',
  food:'M7 3v6.5a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17 21V3c-2.2 1.2-3.5 3.8-3.5 7.2 0 2.1 1.2 3.3 3.5 3.3',
  trends:'M4 19 9.5 12.5l4 3.5L20 7.5M15 7.5h5v5',
  coach:'M12 3.5 14.2 8l4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8L5 8.7 9.8 8Z',
  plus:'M12 5v14M5 12h14',
  close:'M6 6l12 12M18 6 6 18',
  check:'m5 12.5 4.5 4.5L19 7.5',
  chev:'m9 6 6 6-6 6',
  cart:'M3 4h2.5l2.2 10.5a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L20 8H6.2M9.5 19.5h.01M17 19.5h.01',
  calendar:'M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4',
  bars:'M5 20V11M10 20V5M15 20v-7M20 20V9',
  chat:'M4.5 5.5h15v10h-8l-4.5 3.5v-3.5h-2.5z',
  posture:'M12 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4M12 9v6.5M7 11l5-1.5 5 1.5M9 20.5l3-5 3 5',
  heart:'M12 19.5s-7-4.3-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.1c0 5.1-7 9.4-7 9.4ZM3.5 12.5h4l1.5-2.5 2 4.5 1.5-2h8',
  joint:'M7 4.5c2 2 2.5 4.5 2 7M17 19.5c-2-2-2.5-4.5-2-7M9 11.5a3 3 0 1 0 6 1',
  camera:'M4 7.5h3.5L9 5.5h6l1.5 2H20v11H4zM12 10.5a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6',
  spark:'M12 3.5c.6 4.3 2.2 5.9 6.5 6.5-4.3.6-5.9 2.2-6.5 6.5-.6-4.3-2.2-5.9-6.5-6.5 4.3-.6 5.9-2.2 6.5-6.5ZM18.5 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5',
  phone:'M7.5 3.5h9v17h-9zM11 17.5h2',
  target:'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 11.5v1',
  edit:'M5 19l1-4.5L15.5 5l3.5 3.5L9.5 18zM13.5 7l3.5 3.5',
  clock:'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17M12 7.5V12l3 2',
  scan:'M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 8.5v7M11 8.5v7M13.5 8.5v7M16 8.5v7',
  bowl:'M3.5 11.5h17a8.5 8.5 0 0 1-17 0ZM8 8c0-1.5 1-2 1-3.5M12 8c0-1.5 1-2 1-3.5M16 8c0-1.5 1-2 1-3.5',
  bolt:'M13 3.5 5.5 13.5H12l-1 7 7.5-10H12z',
  cloud:'M7 18.5a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 9a4.8 4.8 0 0 1 .5 9.5zM12 11v5M9.8 13.2 12 11l2.2 2.2'
 };
 const icon=(n,extra='')=>'<svg viewBox="0 0 24 24" aria-hidden="true" '+extra+'><path d="'+ICON[n]+'"/></svg>';
 window.FitnessOSIcon=icon;
 const DEMO=window.FitnessDemos||{svg:()=>'',kindFor:()=>'generic',pauseAll(){},resumeAll(){}};

 /* ------------------------------------------------------------------
    Data helpers
    ------------------------------------------------------------------ */
 const DEFAULT_TARGETS={calories:2300,protein:180,steps:8000,sleepHours:7.5};
 const WEEK_PLAN=[...liftingWeek,'Recovery','Recovery'];
 /* Per-tick memo: one render pass (e.g. six exercise cards) shares sorted history and
    readiness instead of recomputing it per card. Cleared at the end of the tick, so it
    can never serve stale data across edits. */
 const tickCache=new Map();
 function memo(key,fn){if(tickCache.has(key))return tickCache.get(key);if(!tickCache.size)queueMicrotask(()=>tickCache.clear());const v=fn();tickCache.set(key,v);return v}
 const workoutsDesc=()=>memo('wdesc',()=>db.workouts.filter(w=>w&&Array.isArray(w.exercises)&&typeof w.date==='string').sort((a,b)=>b.date.localeCompare(a.date)));
 function dailyFor(date){return db.daily.find(x=>x.date===date)||null}
 function seriesFor(key,fromDate){
  return db.daily.filter(x=>x&&x.date>=fromDate&&N(x[key])!==null).map(x=>({date:x.date,v:N(x[key])})).sort((a,b)=>a.date.localeCompare(b.date));
 }
 function volumeSeries(fromDate){
  const by={};
  db.workouts.forEach(w=>{if(!w||w.date<fromDate||!Array.isArray(w.exercises))return;let v=0;w.exercises.forEach(e=>(e.sets||[]).forEach(s=>{if(s&&typeof s==='object')v+=(N(s.weight)||0)*(N(s.reps)||0)}));by[w.date]=(by[w.date]||0)+v});
  return Object.entries(by).map(([date,v])=>({date,v})).sort((a,b)=>a.date.localeCompare(b.date));
 }
 function mealState(){try{return getNutritionState()}catch(e){return {}}}
 function mealDone(state,di,mi){const date=nutritionWeekDate(di);return state[nutritionMealKey(date,di,mi)]===true||state['m'+di+'_'+mi]===true}
 function todayFacts(){
  const date=T(),di=dayIdx(),rec=dailyFor(date)||{},state=mealState();
  let meals=0,kcal=0,protein=0;
  nutritionPlan[di].meals.forEach((m,mi)=>{if(mealDone(state,di,mi)){meals++;kcal+=m[2];protein+=m[3]}});
  try{const ex=window.FitnessOSExtras&&FitnessOSExtras.extraTotals(date);if(ex&&ex.n){kcal+=Math.round(ex.k);protein+=Math.round(ex.p)}}catch(e){}
  const steps=N(rec.steps)||0,workout=db.workouts.find(w=>w.date===date)||null;
  let posture=false;try{posture=localStorage.getItem(postureStorageKey())==='1'}catch(e){}
  return {date,di,rec,checkin:N(rec.weight)!==null||N(rec.sleep)!==null,steps,workout,meals,kcal,protein,posture};
 }
 function plannedType(date){return WEEK_PLAN[dayIdx(date)]}
 function sessionExercises(type){
  return (templates[type]||[]).filter(([name])=>!LEG_RE.test(name)||(legMachinesEnabled()&&!hipFlare()))
    .map(([name,sets,reps])=>type==='Upper B'&&movePlan().pull&&/pulldown/i.test(name)?{name:'Assisted pull-up',sets:2,reps:'5–8'}:{name,sets:Number(sets),reps});
 }
 function repRange(r){const m=String(r||'').match(/(\d+)\D+(\d+)/);if(m)return [Number(m[1]),Number(m[2])];const n=parseInt(r,10);return Number.isFinite(n)?[n,n]:[10,12]}
 function lastSetsFor(name){
  for(const w of workoutsDesc()){const e=w.exercises.find(x=>x&&x.name===name);if(e&&Array.isArray(e.sets)){const sets=e.sets.filter(s=>s&&typeof s==='object'&&(N(s.weight)!==null||N(s.reps)!==null));if(sets.length)return {date:w.date,sets}}}
  return null;
 }

 /* ------------------------------------------------------------------
    Coach plan (from Claude) + rules engine fallback
    ------------------------------------------------------------------ */
 const PLAN_KEY='fitnessOS_coach_plan_v1';
 const PLAN_SCHEMA='fitness-os-coach-plan/1',SUMMARY_SCHEMA='fitness-os-coach-summary/1';
 const str=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
 const num=(v,a,b)=>{const n=N(v);return n===null||n<a||n>b?null:n}; // out-of-range values are dropped, never clamped
 function validatePlan(p){
  if(!p||typeof p!=='object'||p.schema!==PLAN_SCHEMA||!validISODate(p.forDate)||!validISODate(p.basedOn))return null;
  const out={schema:PLAN_SCHEMA,forDate:p.forDate,basedOn:p.basedOn,source:'claude',generatedAt:str(p.generatedAt,40),
   headline:str(p.headline,160),notes:(Array.isArray(p.notes)?p.notes:[]).map(n=>str(n,240)).filter(Boolean).slice(0,4),
   flags:(Array.isArray(p.flags)?p.flags:[]).map(n=>str(n,160)).filter(Boolean).slice(0,3),targets:{},nextSession:null};
  const t=p.targets&&typeof p.targets==='object'?p.targets:{};
  const tc=num(t.calories,1500,3500),tp=num(t.protein,100,260),ts=num(t.steps,2000,20000),tz=num(t.sleepHours,5,10);
  if(tc!==null)out.targets.calories=Math.round(tc);if(tp!==null)out.targets.protein=Math.round(tp);if(ts!==null)out.targets.steps=Math.round(ts);if(tz!==null)out.targets.sleepHours=tz;
  const s=p.nextSession;
  if(s&&typeof s==='object'){
   const type=str(s.type,40);
   const ex=(Array.isArray(s.exercises)?s.exercises:[]).slice(0,8).map(e=>e&&typeof e==='object'?{name:str(e.name,60),sets:num(e.sets,1,5),repsLow:num(e.repsLow,1,30),repsHigh:num(e.repsHigh,1,30),load:num(e.load,0,1000),rir:num(e.rir,0,5),cue:str(e.cue,160)}:null).filter(e=>e&&e.name&&!/squat|deadlift|lunge|\brdl\b|good morning|step-?up|hack|smith|split|hip thrust|barbell|dumbbell.*(leg|calf)/i.test(e.name));
   if(type)out.nextSession={type,exercises:ex,note:str(s.note,200)};
  }
  if(p.answer&&typeof p.answer==='object'&&str(p.answer.text,1200))out.answer={question:str(p.answer.question,400),askedAt:str(p.answer.askedAt,40),text:str(p.answer.text,1200)};
  if(p.weekly&&typeof p.weekly==='object'&&str(p.weekly.headline,200))out.weekly={headline:str(p.weekly.headline,200),wins:(Array.isArray(p.weekly.wins)?p.weekly.wins:[]).map(n=>str(n,200)).filter(Boolean).slice(0,3),focus:(Array.isArray(p.weekly.focus)?p.weekly.focus:[]).map(n=>str(n,200)).filter(Boolean).slice(0,3),weekOf:str(p.weekly.weekOf,10)};
  return out;
 }
 function storedPlan(){return validatePlan(ls.get(PLAN_KEY,null))}
 function activePlan(){const p=storedPlan();if(!p)return null;const t=T();return p.forDate>=t&&p.forDate<=addDays(t,7)?p:null}
 function targets(){const p=activePlan(),base={...DEFAULT_TARGETS,calories:N(db.profile.calories)||2300,protein:N(db.profile.protein)||180,steps:stepFloor(),sleepHours:N(db.profile.sleepTarget)||7.5};return {...base,...(p?p.targets:{})}}
 /* Profile & goals (editable in More → Goals & profile) */
 const prof=()=>db.profile||{};
 const userName=()=>String(prof().name||'Rachit').slice(0,30);
 const goalWeight=()=>N(prof().target)||180;
 const HHMM=/^\d{2}:\d{2}$/;
 const toMin=h=>{const [a,b]=h.split(':').map(Number);return a*60+b};
 const toHHMM=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
 const clock=h=>new Date('2000-01-01T'+h).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
 /* Bedtime plan. 'wake' mode: wake time − sleep target − 15 min to fall asleep.
    If the last 3 logged nights average 30+ min under target, bed moves earlier by
    half the shortfall (max 30 min) until you catch up. */
 function bedPlan(date){
  date=date||T();const p=prof(),target=N(p.sleepTarget)||7.5,wake=HHMM.test(p.wakeTime||'')?p.wakeTime:null;
  const mode=p.bedMode==='fixed'||!wake?'fixed':'wake';
  const base=mode==='wake'?toHHMM(toMin(wake)-target*60-15):(HHMM.test(p.bedtime||'')?p.bedtime:'23:00');
  const nights=seriesFor('sleep',addDays(date,-10)).filter(x=>x.date<=date).slice(-3);
  const avg=nights.length===3?nights.reduce((a,b)=>a+b.v,0)/3:null,short=avg!==null?target-avg:0;
  const shift=short>=0.5?Math.min(30,Math.round(short*60/2/5)*5):0;
  const bed=toHHMM(toMin(base)-shift);
  return {bed,base,wake:mode==='wake'?wake:null,mode,target,avg,shift,label:clock(bed),why:shift?'3-night average '+fmt(avg,1)+' h, so bed '+shift+' min earlier until you catch up':''};
 }
 const bedtime=()=>bedPlan().bed;
 const ageYears=()=>{const y=N(prof().birthYear)||1994;return y&&y>1920?new Date().getFullYear()-y:null};
 function hrZone(){const a=ageYears();if(!a)return null;const max=Math.round(208-0.7*a);return {max,lo:Math.round(max*0.6),hi:Math.round(max*0.7)}}
 /* Rising step floor: last week's average rounded to 500, plus 500 (5,000–10,000), recalculated each Monday */
 function stepFloor(){
  if(prof().stepMode==='fixed'&&N(prof().stepGoal))return N(prof().stepGoal);
  const t=T(),mon=addDays(t,-dayIdx(t)),saved=prof().stepFloor;
  if(saved&&saved.week===mon&&N(saved.value))return N(saved.value);
  const prev=seriesFor('steps',addDays(mon,-7)).filter(p=>p.date<mon);
  let v=8000;if(prev.length>=4){const avg=prev.reduce((a,b)=>a+b.v,0)/prev.length;v=clamp(Math.round(avg/500)*500+500,5000,10000)}
  db.profile.stepFloor={week:mon,value:v};try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}
  return v;
 }
 /* Readiness: last night's sleep, resting HR vs your 28-day baseline, energy and hip score */
 function readiness(date){date=date||T();return memo('rd:'+date,()=>readinessNow(date))}
 function readinessNow(date){
 const rec=dailyFor(date)||{};let score=100,used=0;const why=[];
  const sl=N(rec.sleep);if(sl!==null){used++;if(sl<6){score-=25;why.push('short sleep ('+fmt(sl,1)+' h)')}else if(sl<6.5){score-=15;why.push('sleep under 6.5 h')}else if(sl<7){score-=5}}
  const rhr=N(rec.rhr),base=seriesFor('rhr',addDays(date,-28)).filter(p=>p.date<date).map(p=>p.v).sort((a,b)=>a-b);
  if(rhr!==null&&base.length>=5){used++;const med=base[Math.floor(base.length/2)];if(rhr>=med+6){score-=25;why.push('resting HR '+Math.round(rhr-med)+' above usual')}else if(rhr>=med+3){score-=10;why.push('resting HR a bit high')}}
  const en=N(rec.energy);if(en!==null){used++;if(en<=1){score-=25;why.push('very low energy')}else if(en===2){score-=15;why.push('low energy')}else if(en===3)score-=5}
  const hip=N(rec.hip);if(hip!==null){used++;if(hip>=6){score-=15;why.push('hip '+hip+'/10')}}
  if(!used)return null;
  const level=score>=75?'green':score>=55?'amber':'red';
  return {score:Math.max(0,score),level,why,label:{green:'Ready to train',amber:'Train, hold loads',red:'Go lighter today'}[level]};
 }
 /* Planned lighter week every 6th week of training */
 function programWeek(date){
  if(movePlan().start)return moveWeek();
  const first=memo('firstTraining',()=>{let f=null;db.workouts.forEach(w=>{if(w&&templates[w.type]&&typeof w.date==='string'&&(!f||w.date<f))f=w.date});return f});if(!first)return null;const firsts=[first];
  const start=addDays(firsts[0],-dayIdx(firsts[0])),cur=addDays(date||T(),-dayIdx(date||T()));
  return Math.floor((new Date(cur+'T12:00:00')-new Date(start+'T12:00:00'))/(7*864e5))+1;
 }
 const isDeloadWeek=d=>{const w=programWeek(d);return !!w&&w%6===0};
 /* Lower body: machines only, skipped when hips flare */
 const LEG_RE=/leg press|leg curl|leg extension|abduction|calf raise/i;
 /* Effort targets: arm, delt and calf isolation can go to 1 rep in reserve; compounds and leg machines stay at 2. */
 const ISO_RE=/lateral raise|biceps|\bcurl\b|triceps|pec deck|fly|calf/i;
 const rirTarget=()=>3;
 function hipFlare(){return memo('hipFlare',hipFlareNow)}
 function hipFlareNow(){const rec=dailyFor(T())||{},h=N(rec.hip);if(h!==null&&h>=6)return 'hip '+h+'/10 today';const hc=Array.isArray(prof().hipChecks)?prof().hipChecks:[];const a=hc[hc.length-1],b=hc[hc.length-2];if(a&&b&&a.date>=addDays(T(),-7)&&['stiffness','pain','socks'].some(k=>N(a[k])>=N(b[k])+2))return 'hip check got worse this week';return null}
 /* Estimated 1-rep max and personal bests */
 const e1=(w,r)=>w>0&&r>0?w*(1+r/30):0;
 function bestBefore(name,date){let b=0;db.workouts.forEach(w=>{if(w.date>=date||!Array.isArray(w.exercises))return;const e=w.exercises.find(x=>x&&x.name===name);(e&&e.sets||[]).forEach(s=>{b=Math.max(b,e1(N(s&&s.weight)||0,N(s&&s.reps)||0))})});return b}
 function sessionPRs(record){
  return (record.exercises||[]).map(e=>{let top=null;(e.sets||[]).forEach(s=>{const v=e1(N(s.weight)||0,N(s.reps)||0);if(!top||v>top.v)top={v,w:N(s.weight),r:N(s.reps)}});const prev=bestBefore(e.name,record.date);return top&&prev>0&&top.v>prev*1.005?{name:e.name,w:top.w,r:top.r,e1:Math.round(top.v),gain:Math.round(top.v-prev)}:null}).filter(Boolean);
 }
 /* Hard sets per muscle group this week */
 const MUSCLE=[[/incline|chest press|seated chest/i,'Chest'],[/row|pulldown|pull-up/i,'Back'],[/lateral raise|reverse pec/i,'Shoulders'],[/biceps/i,'Biceps'],[/triceps/i,'Triceps'],[/leg press|leg extension/i,'Quads'],[/leg curl|leg press|abduction/i,'Hamstrings & glutes'],[/calf/i,'Calves']];
 function muscleSets(fromDate,toDate){
  const out={Chest:0,Back:0,Shoulders:0,Biceps:0,Triceps:0,Quads:0,'Hamstrings & glutes':0,Calves:0};
  db.workouts.forEach(w=>{if(w.date<fromDate||w.date>toDate)return;(w.exercises||[]).forEach(e=>{const n=(e.sets||[]).filter(s=>s&&(N(s.reps)||0)>0).length;if(!n)return;MUSCLE.forEach(([re,m])=>{if(re.test(e.name)&&!(m==='Biceps'&&/leg/i.test(e.name)))out[m]+=n})})});
  return out;
 }
 /* Goal projection from the last 4 weeks of weigh-ins */
 function projection(){
  const t=T(),w=seriesFor('weight',addDays(t,-27));if(w.length<8)return null;
  const x0=new Date(w[0].date+'T12:00:00').getTime(),xs=w.map(p=>(new Date(p.date+'T12:00:00').getTime()-x0)/864e5),ys=w.map(p=>p.v);
  const n=xs.length,mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n;
  const slope=xs.reduce((a,x,i)=>a+(x-mx)*(ys[i]-my),0)/(xs.reduce((a,x)=>a+(x-mx)**2,0)||1); // lb per day
  const now=my+slope*(xs[n-1]-mx),goal=goalWeight(),left=now-goal,perWeek=-slope*7;
  if(left<=0)return {reached:true,now,perWeek};
  if(perWeek<0.1)return {stalled:true,now,perWeek,left};
  const days=left/(perWeek/7),eta=addDays(t,Math.round(days));
  const extra=0.0002*(N(now)||230)*2000*7/3500; // ~0.0002 kcal per lb of body weight per step
  const faster=left/((perWeek+extra)/7);
  return {now,perWeek,left,eta,weeks:Math.round(days/7),soonerWeeks:Math.max(0,Math.round((days-faster)/7)),extraPerWeek:extra};
 }
 const monthYear=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short',year:'numeric'});
 /* Protein pacing */
 const PROTEIN_BOOSTERS=[['Greek yogurt 0% (175 g)',100,19,6,0],['Protein shake (1 scoop, water)',120,25,3,1.5],['Cottage cheese 1% (1 cup)',165,28,6,2],['Canned tuna in water (1 can)',120,26,0,1],['Liquid egg whites (1 cup)',125,26,2,0],['Rotisserie chicken breast (150 g)',240,45,0,6],['Skyr / Oikos Pro (1 cup)',150,25,10,0],['Edamame (1 cup, shelled)',190,17,14,8],['Protein bar (60 g)',220,20,22,8],['Smoked salmon (100 g)',120,20,0,4]];
 function openProtein(){
  const f=todayFacts(),t=targets(),left=Math.max(0,t.protein-f.protein),perMeal=Math.round(t.protein/4);
  openSheet('Protein boosters','<p class="note">'+(left?'<b>'+left+' g</b> to go today. Aim for about <b>'+perMeal+' g</b> per meal; spreading it out helps keep muscle while you lose weight.':'Protein target hit today. Nice.')+'</p><div class="plan-list" style="margin-top:10px">'+PROTEIN_BOOSTERS.map((b,i)=>'<button type="button" class="plan-row tap" data-boost="'+i+'" style="text-align:left;color:var(--text);width:100%"><span class="mini" style="display:grid;place-items:center;">'+icon('bolt')+'</span><span><b>'+esc(b[0])+'</b><small>'+b[1]+' kcal · C '+b[3]+' · F '+b[4]+'</small></span><span class="load">'+b[2]+' g<small>protein</small></span></button>').join('')+'</div><p class="note" style="font-size:12px;margin-top:10px">Tap to log it as eaten today.</p>');
  $$('[data-boost]',$('#sheetBody')).forEach(btn=>btn.onclick=()=>{const b=PROTEIN_BOOSTERS[Number(btn.dataset.boost)];if(window.FitnessOSExtras)FitnessOSExtras.addFood(T(),{name:b[0],kcal:b[1],protein:b[2],carbs:b[3],fat:b[4],servings:1,unit:'serving'});toastSafe('Logged '+b[2]+' g protein.');closeSheet()});
 }
 function historyFor(name,n){
  n=n||4;const out=[];
  for(const w of workoutsDesc()){const e=w.exercises.find(x=>x&&x.name===name);if(!e||!Array.isArray(e.sets))continue;const best=Math.max(0,...e.sets.filter(s=>s&&typeof s==='object').map(s=>(N(s.weight)||0)*(1+(N(s.reps)||0)/30)));if(best>0){out.push({date:w.date,best,sets:e.sets});if(out.length>=n)break}}
  return out;
 }
 // Two sessions in a row below the one before → suggest a lighter week for that exercise.
 function needsDeload(name){const h=historyFor(name,3);return h.length===3&&h[0].best<h[1].best*0.98&&h[1].best<h[2].best*0.98}
 function signals(){
  const out=[],t=T(),w=seriesFor('weight',addDays(t,-27));
  const avg=(a)=>a.length?a.reduce((x,y)=>x+y.v,0)/a.length:null;
  const recent=avg(w.filter(p=>p.date>addDays(t,-7))),older=avg(w.filter(p=>p.date<=addDays(t,-21)));
  if(w.length>=10&&recent!=null&&older!=null&&(recent-older)>-0.5)out.push('Weight plateau: 7-day average '+fmt(recent,1)+' lb vs '+fmt(older,1)+' lb three weeks ago. Check calories and steps before changing training.');
  const sl=seriesFor('sleep',addDays(t,-6));const sa=avg(sl);
  if(sl.length>=4&&sa<6.5)out.push('Sleep debt: '+fmt(sa,1)+' h average this week. Recovery limits progress more than training does.');
  const names=[...new Set(Object.values(templates).flat().map(x=>x[0]))].filter(needsDeload);
  if(isDeloadWeek(t))out.push('Planned lighter week (week '+programWeek(t)+'): loads about −10% and one fewer set per exercise.');
  const rd=readiness();if(rd&&rd.level!=='green')out.push('Readiness '+rd.level+' today: '+(rd.why.join(', ')||'mixed signals')+'.');
  const fl=hipFlare();if(fl)out.push('Leg machines paused: '+fl+'.');
  if(names.length)out.push('Performance dipped two sessions in a row on '+names.join(', ')+'. Take a lighter week (about −10%) on '+(names.length>1?'these':'that')+'.');
  return out;
 }
 function recommend(name,repsText,type){
  const r=baseRecommend(name,repsText,type);
  if(type==='Upper C'){
   // Light technique work should never inherit a proposed increase or ratchet a shared load down each Friday.
   return {...r,load:null,rir:4,sets:readiness()?.level==='red'||isDeloadWeek(T())?1:r.sets??2,increase:false,note:'Lighter Friday. Choose a comfortable load that leaves four clean reps. Focus on even left and right movement.'};
  }
  if(LEG_RE.test(name)){const fl=hipFlare();if(fl)return {...r,skip:true,load:r.load,sets:0,note:'Skip today ('+fl+'). Upper-body work only until it settles.'};if(!r.note||/^First time/.test(r.note))r.note='Machine only: stop 3 reps short of failure and keep the range pain-free'+(/press/i.test(name)?' (knees to about 90° for now).':'.')}
  const step=v=>v==null?v:Math.max(0,Math.round(v/2.5)*2.5);
  if(isDeloadWeek(T())&&r.load!=null)return {...r,load:step(r.load*0.9),sets:Math.max(1,(r.sets||2)-1),note:'Planned lighter week (every 6th week): about −10% and one fewer set. Recover, then build back.'};
  const rd=readiness();
  if(rd&&rd.level==='red')return {...r,load:r.load!=null&&r.increase?r.prevLoad:r.load,sets:Math.max(1,(r.sets||2)-1),note:'Low readiness ('+rd.why.join(', ')+'): one fewer set, no load increase.'};
  if(rd&&rd.level==='amber'&&r.increase)return {...r,load:r.prevLoad,note:'Readiness is amber ('+(rd.why[0]||'mixed signals')+'): hold '+fmt(r.prevLoad,1)+' lb today instead of increasing.'};
  return r;
 }
 function baseRecommend(name,repsText,type){
  const p=activePlan();
  if(name==='Assisted pull-up')return {source:'rules',load:null,repsLow:5,repsHigh:8,rir:3,note:'Choose enough assistance for 3 reps in reserve. Record assistance in notes. Keep pulls smooth.'};
  if(p&&p.nextSession&&(!type||p.nextSession.type===type)){
   const e=p.nextSession.exercises.find(x=>x.name.toLowerCase()===name.toLowerCase());
   if(e&&e.sets<=2&&e.rir>=3&&e.sets>=1&&e.load!=null&&e.load<=(N(lastSetsFor(name)?.sets?.[0]?.weight)??0)){const [lo,hi]=repRange(repsText);return {source:'claude',load:e.load,repsLow:lo,repsHigh:hi,rir:e.rir,sets:e.sets,note:e.cue||p.headline||''}}
  }
  const [lo,hi]=repRange(repsText),last=lastSetsFor(name),tg=rirTarget(name);
  if(!last)return {source:'rules',load:null,repsLow:lo,repsHigh:hi,rir:tg,note:'First time: pick a load that leaves '+tg+'–'+(tg+1)+' reps in reserve.'};
  const ws=last.sets.map(s=>N(s.weight)).filter(v=>v!==null),w=ws.length?Math.max(...ws):null;
  const reps=last.sets.map(s=>N(s.reps)||0),rirs=last.sets.map(s=>N(s.rir));
  const allTop=reps.length&&reps.every(r=>r>=hi),rirKnown=rirs.every(r=>r!==null),rirOk=rirKnown&&rirs.every(r=>r>=tg),hard=rirs.some(r=>r!==null&&r<tg);
  if(w!==null&&needsDeload(name)){const d=Math.max(0,Math.round(w*0.9/2.5)*2.5);return {source:'rules',load:d,repsLow:lo,repsHigh:hi,rir:tg+1,note:'Down two sessions in a row: lighter week at '+fmt(d,1)+' lb to recover, then build back.'}}
  const previous=historyFor(name,2)[1];
  if(w!==null&&allTop&&rirOk&&reps.length>=2&&previous&&previous.sets.length>=2&&previous.sets.every(s=>N(s.weight)===w&&N(s.reps)>=hi&&N(s.rir)>=tg)){const step=w<30?2.5:5;return {source:'rules',increase:true,prevLoad:w,load:w+step,repsLow:lo,repsHigh:hi,rir:tg,note:'Every set hit '+hi+' reps with '+tg+'+ in reserve twice, so add '+step+' lb.'}}
  if(hard)return {source:'rules',load:w,repsLow:lo,repsHigh:hi,rir:tg,note:'Last session was close to failure. Repeat the load and own the technique.'};
  if(!rirKnown)return {source:'rules',load:w,repsLow:lo,repsHigh:hi,rir:tg,note:'Record RIR before increasing. Repeat '+fmt(w,1)+' lb.'};
  const avg=Math.round(reps.reduce((a,b)=>a+b,0)/reps.length);
  return {source:'rules',load:w,repsLow:lo,repsHigh:hi,rir:tg,targetReps:Math.min(hi,avg+1),note:'Same load, aim for '+Math.min(hi,avg+1)+' reps per set.'};
 }
 function sessionTypeFor(date){
  const p=activePlan();
  if(p&&p.nextSession&&p.forDate===date&&p.nextSession.type===plannedType(date))return p.nextSession.type;
  return plannedType(date);
 }
 function coachHeadline(){
  const p=activePlan();if(p&&p.headline)return {text:p.headline,claude:true};
  const f=todayFacts();
  if(!f.checkin)return {text:'Start with a 1-minute check-in: weight and sleep.',claude:false};
  if(f.workout)return {text:'Session logged. Recovery, protein and sleep finish the job.',claude:false};
  const t=sessionTypeFor(T());
  if(/recovery/i.test(t))return {text:'Recovery day: walk, posture reset and protein.',claude:false};
  if(/conditioning/i.test(t))return {text:'Easy pace today: you should be able to talk in full sentences.',claude:false};
  return {text:'Today: '+t+'. Keep 3 reps in reserve and breathe through every rep.',claude:false};
 }

 /* ------------------------------------------------------------------
    Shell: navigation, sheets, toasts
    ------------------------------------------------------------------ */
 const SCREENS={home:'Today',session:'Workout',train:'Detailed logger',food:'Food',trends:'Progress',coachhub:'Coach'};
 const LEGACY_MAP={overview:'home',workout:'train',nutrition:'food',progress:'trends'};
 let current='home';
 const renderers={};
 function show(id){
  if(!SCREENS[id])id='home';
  clearInterval(flowTick);
  current=id;
  $$('.screen').forEach(s=>{const on=s.id===id;s.hidden=!on;if(on){s.classList.remove('enter');void s.offsetWidth;s.classList.add('enter')}});
  $$('.tabbar .tab').forEach(b=>{const on=b.dataset.tab===(['session','train','coachhub'].includes(id)?'home':id);b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  $('#appTitle').textContent=SCREENS[id];
  $('#app').dataset.screen=id;
  setSubtitle(id);
  if(id==='trends')renderRankChip();
  if(renderers[id])renderers[id]();
  try{sessionStorage.setItem('fos_screen',id)}catch(e){}
 }
 function setSubtitle(id){
  const el=$('#greet');if(!el)return;const f=todayFacts(),t=targets();
  const h=new Date().getHours(),greet=(h<12?'Good morning':h<18?'Good afternoon':'Good evening')+', '+userName();
  const txt={home:(h<12?'Good morning':h<18?'Good afternoon':'Good evening'),
   train:f.workout?'Done today: '+f.workout.type:/recovery/i.test(sessionTypeFor(f.date))?'Recovery day':'Planned: '+sessionTypeFor(f.date),
   food:Math.max(0,t.calories-f.kcal).toLocaleString()+' kcal · '+Math.max(0,t.protein-f.protein)+' g protein to go',
   trends:moveTotal()+' moderate min · '+moveGoals[Math.floor((moveWeek()-1)/2)]+' goal',
   session:'Gym · 45 min lifting · Week '+moveWeek(),
   coachhub:'Your plan for the next session'}[id]||'';
  el.textContent=txt;
 }
 const legacyShow=window.showTab;
 window.showTab=function(id){
  if(SCREENS[id])return show(id);
  if(id==='daily')return openLegacy('daily','Full check-in');
  if(id==='coach')return openLegacy('progress','History & data',d=>{const c=$('[data-coach]',d);if(c){c.open=true;setTimeout(()=>c.scrollIntoView({block:'start'}),60)}});
  if(LEGACY_MAP[id])return show(LEGACY_MAP[id]);
  if(typeof legacyShow==='function')legacyShow(id);
 };

 let sheetCleanup=null,sheetOpener=null;
 function openSheet(title,content,onClose){
  closeSheet(true);
  const sheet=$('#sheet'),body=$('#sheetBody');
  sheetOpener=document.activeElement;
  $('#sheetTitle').textContent=title;
  body.innerHTML='';
  if(typeof content==='string')body.innerHTML=content;else if(content)body.appendChild(content);
  sheet.hidden=false;sheet.classList.remove('closing');
  $('#app').inert=true;
  sheetCleanup=onClose||null;
  body.scrollTop=0;
  setTimeout(()=>$('#sheetClose').focus(),30);
  if(DEMO.resumeAll)DEMO.resumeAll(body);
  return body;
 }
 function closeSheet(immediate){
  const sheet=$('#sheet');if(!sheet||sheet.hidden)return;
  const done=()=>{sheet.hidden=true;sheet.classList.remove('closing');$('#app').inert=false;if(DEMO.pauseAll)DEMO.pauseAll($('#sheetBody'));const fn=sheetCleanup;sheetCleanup=null;if(fn)fn();if(sheetOpener&&sheetOpener.focus)try{sheetOpener.focus({preventScroll:true})}catch(e){}refresh()};
  if(immediate||calm()){done();return}
  sheet.classList.add('closing');setTimeout(done,230);
 }
 /* The classic screens are hidden in the app shell, so their re-render after each save
    runs at idle time instead of on the tap. Opening one renders it first. */
 let legacyQueued=false,legacyFlushing=false;const legacyFns=new Set();
 const idle=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:1500}):f=>setTimeout(f,250);
 function flushLegacy(){legacyQueued=false;legacyFlushing=true;const fns=[...legacyFns];legacyFns.clear();try{if(typeof window.render==='function')window.render();fns.forEach(f=>f())}catch(e){console.warn('Classic view render failed',e)}finally{legacyFlushing=false}}
 /* Same for the classic nutrition list, re-rendered after every meal tap. */
 function deferRenderer(name){const fn=window[name];if(typeof fn!=='function'||fn._deferred)return;const w=function(){if(window.__deferLegacy&&window.__deferLegacy()){legacyFns.add(fn);return}return fn.apply(this,arguments)};w._deferred=true;window[name]=w}
 window.__deferLegacy=function(){
  if(legacyFlushing||!document.body.classList.contains('shell'))return false;
  const sh=document.getElementById('sheet');if(sh&&!sh.hidden&&sh.querySelector('#sheetBody .view'))return false;
  if(!legacyQueued){legacyQueued=true;idle(flushLegacy)}
  return true;
 };
 function openLegacy(sectionId,title,after){
  const sec=document.getElementById(sectionId);if(!sec)return;
  if(legacyQueued)flushLegacy();
  const home=sec.parentNode,marker=document.createComment('legacy:'+sectionId);
  home.insertBefore(marker,sec);
  sec.classList.remove('hidden');
  const body=openSheet(title,sec,()=>{marker.parentNode.insertBefore(sec,marker);marker.remove();sec.classList.add('hidden')});
  if(after)after(sec,body);
 }
 function openNode(node,title){
  // Borrow a single legacy element (e.g. the quick check-in card) for a sheet.
  if(!node)return;
  const marker=document.createComment('borrowed');node.parentNode.insertBefore(marker,node);
  openSheet(title,node,()=>{marker.parentNode.insertBefore(node,marker);marker.remove()});
 }
 function confetti(){
  if(calm())return;
  const box=document.createElement('div');box.className='confetti';
  const colors=['#b9f26e','#5fe1c1','#ffc16b','#a99cff','#f2f6f8'];
  for(let i=0;i<46;i++){const p=document.createElement('i');p.style.left=Math.random()*100+'%';p.style.background=colors[i%colors.length];p.style.setProperty('--dx',(Math.random()*160-80)+'px');p.style.setProperty('--r',(Math.random()*720-360)+'deg');p.style.animationDelay=(Math.random()*.25)+'s';box.appendChild(p)}
  document.body.appendChild(box);setTimeout(()=>box.remove(),2200);
 }
 function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}}
 function countUp(el,to,dec=0){
  if(!el)return;const n=Number(to);
  if(!Number.isFinite(n)||calm()){el.textContent=fmt(to,dec);return}
  const from=Number(el.dataset.v||0),t0=performance.now(),dur=700;el.dataset.v=n;
  const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=fmt(from+(n-from)*e,dec);if(k<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
 }

 /* ------------------------------------------------------------------
    Charts (responsive SVG, scrubbable, keyboard accessible)
    ------------------------------------------------------------------ */
 function smoothPath(pts){
  if(pts.length<2)return pts.length?'M'+pts[0][0]+','+pts[0][1]:'';
  let d='M'+pts[0][0].toFixed(1)+','+pts[0][1].toFixed(1);
  for(let i=0;i<pts.length-1;i++){
   const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2,t=.18;
   const c1=[p1[0]+(p2[0]-p0[0])*t,p1[1]+(p2[1]-p0[1])*t],c2=[p2[0]-(p3[0]-p1[0])*t,p2[1]-(p3[1]-p1[1])*t];
   d+=' C'+c1[0].toFixed(1)+','+c1[1].toFixed(1)+' '+c2[0].toFixed(1)+','+c2[1].toFixed(1)+' '+p2[0].toFixed(1)+','+p2[1].toFixed(1);
  }
  return d;
 }
 function spark(values,color){
  const v=values.filter(x=>x!==null);if(v.length<2)return '';
  const W=100,H=26,min=Math.min(...v),max=Math.max(...v),r=max-min||1;
  const pts=v.map((y,i)=>[i/(v.length-1)*W,H-2-((y-min)/r)*(H-4)]);
  return '<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><path d="'+smoothPath(pts)+'" fill="none" stroke="'+color+'" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
 }
 const chartState={metric:'weight',range:30,first:true};
 const METRICS={
  weight:{label:'Weight',unit:'lb',key:'weight',dec:1,color:'#b9f26e',kind:'line',avg:true,lowerBetter:true},
  waist:{label:'Waist',unit:'in',key:'waist',dec:1,color:'#5fe1c1',kind:'line',lowerBetter:true},
  sleep:{label:'Sleep',unit:'h',key:'sleep',dec:1,color:'#a99cff',kind:'bar',target:()=>targets().sleepHours},
  steps:{label:'Steps',unit:'',key:'steps',dec:0,color:'#5fe1c1',kind:'bar',target:()=>targets().steps},
  rhr:{label:'Resting HR',unit:'bpm',key:'rhr',dec:0,color:'#ff8b94',kind:'line',lowerBetter:true},
  bp:{label:'Blood pressure',unit:'mmHg',key:'sys',key2:'dia',dec:0,color:'#ffc16b',color2:'#a99cff',kind:'line',lowerBetter:true},
  protein:{label:'Protein',unit:'g',key:'protein',dec:0,color:'#ffc16b',kind:'bar',target:()=>targets().protein},
  calories:{label:'Calories',unit:'kcal',key:'calories',dec:0,color:'#b9f26e',kind:'bar',target:()=>targets().calories},
  volume:{label:'Training volume',unit:'lb',dec:0,color:'#a99cff',kind:'bar'},
  strength:{label:'Strength',unit:'lb',dec:0,color:'#ffc16b',kind:'line'},
  muscles:{label:'Sets per muscle',unit:'sets',dec:0,color:'#5fe1c1',kind:'muscles'},
  bodyfat:{label:'Body fat',unit:'%',key:'bodyFat',dec:1,color:'#ff8b94',kind:'line',lowerBetter:true}
 };
 function metricData(m,from){
  if(m==='strength'){const ex=chartState.lift;const pts=[];db.workouts.filter(w=>w.date>=from).sort((a,b)=>a.date.localeCompare(b.date)).forEach(w=>{const e=(w.exercises||[]).find(x=>x&&x.name===ex);if(!e)return;const b=Math.max(0,...(e.sets||[]).map(s=>e1(N(s&&s.weight)||0,N(s&&s.reps)||0)));if(b>0)pts.push({date:w.date,v:Math.round(b)})});return pts}
  if(m==='volume')return volumeSeries(from).map(p=>({date:p.date,v:p.v}));
  const M=METRICS[m],a=seriesFor(M.key,from);
  if(M.key2){const b=new Map(seriesFor(M.key2,from).map(p=>[p.date,p.v]));return a.filter(p=>b.has(p.date)).map(p=>({date:p.date,v:p.v,v2:b.get(p.date)}))}
  return a;
 }
 function drawChart(box,data,M,opts={}){
  const W=Math.max(200,box.clientWidth),H=Math.max(110,box.clientHeight);
  if(!data.length){box.innerHTML='<div class="chart-empty">No '+esc(M.label.toLowerCase())+' logged in this range yet.<br>Log it from Today → + to see your trend.</div>';box.setAttribute('aria-label','No data');return}
  const padL=36,padR=10,padT=12,padB=22,iw=W-padL-padR,ih=H-padT-padB;
  let legend='';
  const vals=data.flatMap(p=>[p.v,p.v2]).filter(v=>v!=null);
  const tgt=M.target?M.target():null;
  let min=Math.min(...vals,tgt??Infinity),max=Math.max(...vals,tgt??-Infinity);
  if(M.kind==='bar')min=0;
  const span=max-min||Math.abs(max)*.1||1;min=M.kind==='bar'?0:min-span*.15;max=max+span*.12;
  const x0=new Date(data[0].date+'T12:00:00').getTime(),x1=new Date(data[data.length-1].date+'T12:00:00').getTime();
  const X=d=>data.length===1?padL+iw/2:padL+((new Date(d+'T12:00:00').getTime()-x0)/(x1-x0||1))*iw;
  const Y=v=>padT+ih-((v-min)/(max-min))*ih;
  const ticks=4,grid=[];for(let i=0;i<=ticks;i++){const v=min+(max-min)*i/ticks,y=Y(v);grid.push('<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" stroke="rgba(255,255,255,.06)"/><text x="'+(padL-6)+'" y="'+(y+3.5).toFixed(1)+'" text-anchor="end" font-size="10" fill="#8697a6">'+esc(fmt(v,M.dec>0&&span<10?1:0))+'</text>')}
  const labels=[],lc=Math.min(data.length,W<420?4:6);for(let i=0;i<lc;i++){const p=data[Math.round(i*(data.length-1)/Math.max(1,lc-1))];const d=new Date(p.date+'T12:00:00');labels.push('<text x="'+X(p.date).toFixed(1)+'" y="'+(H-4)+'" text-anchor="middle" font-size="10" fill="#8697a6">'+d.toLocaleDateString(undefined,{month:'short',day:'numeric'})+'</text>')}
  let body='';const anim=chartState.first&&!calm();
  const gid='g'+Math.random().toString(36).slice(2,8);
  if(M.kind==='bar'){
   const bw=Math.max(3,Math.min(26,iw/Math.max(data.length,1)*.62));
   body=data.map((p,i)=>{const h=Math.max(2,Y(min)-Y(p.v));return '<rect x="'+(X(p.date)-bw/2).toFixed(1)+'" y="'+Y(p.v).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="'+Math.min(6,bw/2).toFixed(1)+'" fill="url(#'+gid+')"'+(anim?' style="transform-origin:'+X(p.date).toFixed(1)+'px '+Y(min).toFixed(1)+'px;animation:barUp .7s '+(i*18)+'ms var(--ease) both"':'')+'/>'}).join('');
  }else{
   const pts=data.map(p=>[X(p.date),Y(p.v)]),path=smoothPath(pts);
   const area=path+' L'+pts[pts.length-1][0].toFixed(1)+','+(padT+ih)+' L'+pts[0][0].toFixed(1)+','+(padT+ih)+' Z';
   body+='<path d="'+area+'" fill="url(#'+gid+')" opacity=".9"'+(anim?' class="fade-in"':'')+'/>';
   body+='<path d="'+path+'" fill="none" stroke="'+M.color+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'+(anim?' class="draw" style="--len:2000"':'')+'/>';
   if(M.key2){const p2=data.map(p=>[X(p.date),Y(p.v2)]);body+='<path d="'+smoothPath(p2)+'" fill="none" stroke="'+M.color2+'" stroke-width="2.4" stroke-linecap="round"'+(anim?' class="draw" style="--len:2000"':'')+'/>'}
   if(M.avg&&data.length>=5){const ma=data.map((p,i)=>{const w=data.slice(Math.max(0,i-6),i+1);return [X(p.date),Y(w.reduce((a,b)=>a+b.v,0)/w.length)]});legend='<span class="chart-legend"><i></i>7-day average</span>';body+='<path d="'+smoothPath(ma)+'" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-dasharray="4 4"/>'}
   const last=pts[pts.length-1];body+='<circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="4.5" fill="'+M.color+'" stroke="#0e161f" stroke-width="2.5"/>';
   if(data.length<=31)body+=pts.slice(0,-1).map(p=>'<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="2" fill="'+M.color+'" opacity=".6"/>').join('');
  }
  if(tgt!=null&&tgt>=min&&tgt<=max)body+='<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+Y(tgt).toFixed(1)+'" y2="'+Y(tgt).toFixed(1)+'" stroke="rgba(255,255,255,.45)" stroke-dasharray="3 5"/><text x="'+(W-padR)+'" y="'+(Y(tgt)-5).toFixed(1)+'" text-anchor="end" font-size="10" fill="rgba(255,255,255,.7)">Target '+esc(fmt(tgt))+'</text>';
  box.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+M.color+'" stop-opacity="'+(M.kind==='bar'?'1':'.35')+'"/><stop offset="1" stop-color="'+M.color+'" stop-opacity="'+(M.kind==='bar'?'.45':'0')+'"/></linearGradient></defs>'+grid.join('')+labels.join('')+body+'<g class="cursor" visibility="hidden"><line y1="'+padT+'" y2="'+(padT+ih)+'" stroke="rgba(255,255,255,.4)"/><circle r="5" fill="#f2f6f8"/></g></svg><div class="chart-tip" hidden></div>'+legend;
  const lastP=data[data.length-1];
  box.setAttribute('aria-label',M.label+' chart, '+data.length+' readings. Latest '+fmt(lastP.v,M.dec)+(M.key2?'/'+fmt(lastP.v2):'')+' '+M.unit+'. Use left and right arrow keys to read values.');
  // Scrubbing
  const svg=$('svg',box),cur=$('.cursor',svg),tip=$('.chart-tip',box);let idx=data.length-1;
  const showAt=i=>{idx=clamp(i,0,data.length-1);const p=data[idx],x=X(p.date),y=Y(p.v);cur.setAttribute('visibility','visible');$('line',cur).setAttribute('x1',x);$('line',cur).setAttribute('x2',x);$('circle',cur).setAttribute('cx',x);$('circle',cur).setAttribute('cy',y);
   tip.hidden=false;tip.innerHTML=esc(fmt(p.v,M.dec))+(M.key2?'/'+esc(fmt(p.v2)):'')+' '+esc(M.unit)+'<small>'+esc(new Date(p.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))+'</small>';
   tip.style.left=clamp(x/W*box.clientWidth,50,box.clientWidth-50)+'px';};
  const hide=()=>{cur.setAttribute('visibility','hidden');tip.hidden=true};
  const nearest=cx=>{const r=box.getBoundingClientRect(),x=(cx-r.left)/r.width*W;let b=0,bd=Infinity;data.forEach((p,i)=>{const d=Math.abs(X(p.date)-x);if(d<bd){bd=d;b=i}});return b};
  box.onpointermove=e=>showAt(nearest(e.clientX));box.onpointerdown=e=>showAt(nearest(e.clientX));box.onpointerleave=hide;
  box.onkeydown=e=>{if(e.key==='ArrowLeft'){showAt(idx-1);e.preventDefault()}else if(e.key==='ArrowRight'){showAt(idx+1);e.preventDefault()}else if(e.key==='Escape')hide()};
  box.onblur=hide;
  chartState.first=false;
 }
 const style=document.createElement('style');style.textContent='@keyframes barUp{from{transform:scaleY(0)}}';document.head.appendChild(style);

 /* ------------------------------------------------------------------
    TODAY
    ------------------------------------------------------------------ */
 function rankInfo(){
  const xp=N(db.profile&&db.profile.arise&&db.profile.arise.xp)||0,table=[['E',0],['D',500],['C',1500],['B',3500],['A',7000],['S',12000]];
  let r=table[0];table.forEach(t=>{if(xp>=t[1])r=t});const next=table.find(t=>xp<t[1]);
  return {xp,rank:r[0],pct:next?(xp-r[1])/(next[1]-r[1]):1,next};
 }
 function renderRankChip(){
  const r=rankInfo(),C=2*Math.PI*13;
  $('#rankChip').innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="3"/><circle cx="16" cy="16" r="13" fill="none" stroke="#b9f26e" stroke-width="3" stroke-linecap="round" stroke-dasharray="'+C+'" stroke-dashoffset="'+(C*(1-r.pct))+'" transform="rotate(-90 16 16)"/><text x="16" y="20.5" text-anchor="middle" font-size="12" font-weight="800" fill="#b9f26e">'+r.rank+'</text></svg><span><b>'+fmt(r.xp)+' XP</b><small>'+(r.next?fmt(r.next[1]-r.xp)+' to '+r.next[0]:'Max rank')+'</small></span>';
  $('#rankChip').setAttribute('aria-label','Hunter rank '+r.rank+', '+r.xp+' XP. Open hunter profile');
 }

 // Daily actions use the same profile, logs and date keys as the detailed views.
 const FLOW_KEY='fitnessOS_guided_day_v1';
 function savedFlow(){
  const s=ls.get(FLOW_KEY,null);
  // A workout already open on upgrade must retain its original exercises.
  if(s?.date===T()&&'brisk' in s&&s.di%2===1)return null;
  return s?.date===T()&&s.di>=0&&s.di<5&&!db.workouts.some(w=>w.date===s.date&&w.type===WEEK_PLAN[s.di])?s:null;
 }
 function checkWeek(){
  const start=movePlan().start||T();
  return clamp(2*Math.floor((Date.parse(T())-Date.parse(start))/1209600000),0,8);
 }
 const dayLog=()=>movePlan().days?.[T()]||{};
 const sideDrills=[
  'Place coins in a circle, one at a time.',
  'Write “Pack my blue gym bag” with your left hand.',
  'Click and drag with your left hand.',
  'Sit and tap your toes between two tape marks.',
  'Hold a counter. Stand mostly on the practice leg and tap with the other foot. Seated heel raises also work.'
 ];
 const practiceDone=()=>sideDrills.every((_,i)=>dayLog()['side'+i]);
 const dayRow=(id,ic,title,sub,done=false)=>`<button type="button" class="day-row${done?' is-done':''}" id="${id}"><span class="day-icon">${icon(done?'check':ic)}</span><span><b>${title}</b><small>${esc(sub)}</small></span>${done?'<strong>Done</strong>':icon('chev')}</button>`;
 function openDetailed(di,type=WEEK_PLAN[di]){
  train.viewDay=di;train.type=type;train.date=T();train.page=0;
  show('train');
 }
 function nextAction(){
  const f=todayFacts(),s=savedFlow();
  if(s)return startGuided(s.di);
  if(f.workout){
   const di=WEEK_PLAN.indexOf(f.workout.type);
   if(di<0)return openLegacy('progress','Workout history');
   return openDetailed(di,f.workout.type);
  }
  if(f.di===6)return openRecap(0);
  if(f.di===5)return openPosture();
  startGuided(f.di);
 }
 renderers.home=function(){
  const f=todayFacts(),s=savedFlow(),w=s?null:f.workout,di=s?.di??f.di;
  const rest=di>=5,rd=readiness(),ex=rest?[]:sessionExercises(WEEK_PLAN[di]),paused=!rest&&!w&&!s&&!ex.length;
  const savedSets=w?.exercises?.reduce((sum,e)=>sum+(e.sets?.length||0),0)||0;
  const plan=s?sessionPlan(s.di):null;
  const day=new Date(f.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long'});
  const title=w?'Workout saved':rest?'Recovery day':moveNames[di];
  const subtitle=w?`${w.type} · ${savedSets?savedSets+' sets':(w.minutes?w.minutes+' min':'Logged')}`:
   s?`In progress · ${plan[s.step]?.name||'Wrap up'}`:
   rest?(f.posture?'Posture reset done':'Rest or take an easy walk'):paused?'Leg machines paused':`Lifting · ${ex.length} exercises`;
  const action=w?'Review workout':paused?'View mobility':s?'Resume workout':di===6?'Weekly review':rest?(f.posture?'Repeat posture reset':'Start posture reset'):'Start workout';
  const checkDone=N(f.rec.weight)!==null&&N(f.rec.sleep)!==null;
  const score=checkWeek(),reviewed=Object.values(movePlan().reviews?.[score]||{}).some(v=>v!=null&&v!=='');
  const sun=f.di===6,side=practiceDone(),aim=targets().steps;
  const label=w?'Logged':rest?di===6?'Review':'min reset':paused?'min prep':'min lifting';
  const main=w?icon('check'):rest?di===6?icon('calendar'):'6–8':paused?PREP_MIN:LIFT_MIN;
  const alert=!rest&&!w&&(paused?'Keep movement easy today. Skip anything uncomfortable.':hipFlare()?'Skip painful movements. Leg machines are paused.':rd?.level==='red'?'Low readiness today. Keep it easy or rest.':'');
  const status=s&&s.step>=plan.length?'Review your sets, then save.':s?`Step ${s.step+1} of ${plan.length} · ${moveDays[di]} plan`:w&&templates[w.type]&&N(dayLog().homeBrisk)==null?'Your lifts are saved. Start your walk when you get home.':w?'Your log is up to date':rest?'Pick a weekday in Week plan to train today.':moveWeek()<3?'Start easy. You can skip any movement.':'Keep a comfortable range and breathe freely.';
  $('#home').innerHTML=`<div class="day-layout">
   <article class="panel day-focus">
    <div class="day-top"><span class="kicker">${esc(day)} · Week ${moveWeek()}</span><button type="button" id="mbHome">Week plan ${icon('chev')}</button></div>
    <div class="day-title"><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div><div class="day-dial ${rest||w?'quiet':''}"><b>${main}</b><small>${label}</small></div></div>
    ${!w&&!rest&&!paused?homeSchedule():''}
    <p class="day-tip${alert?' caution':''}">${esc(alert||status)}</p>
    <button class="btn primary" type="button" id="nextBtn">${action}${icon('chev')}</button>
   </article>
   <div class="day-actions">
    ${w&&templates[w.type]?dayRow('afterGym','clock',walkState()?'Resume home cardio':'After the gym',N(dayLog().homeBrisk)!=null?dayLog().homeBrisk+' moderate min · Edit':'20 min · Walk or bike at home',N(dayLog().homeBrisk)!=null):''}
    ${dayRow('quickAdd','edit','Check-in',checkDone?`${f.rec.weight} lb · ${f.rec.sleep} h sleep`:'Weight & sleep',checkDone)}
    ${dayRow('leftPractice','joint','Left-side practice','5 min · Hands & feet · Optional',side)}
    ${sun&&(w||s)?dayRow('todayRecap','bars','Weekly review','Weight, training & meals'):''}
    ${sun&&!reviewed?dayRow('todayChecks','posture','Mobility & coordination',score?'Week '+score+' · Compare sides':'Starting scores · Everyday tasks'):''}
    <div class="day-foot"><button id="daySteps" type="button">${icon('posture')} ${fmt(f.steps)} / ${fmt(aim)} steps</button><button type="button" id="dayFood">${icon('food')} ${f.meals}/4 meals</button></div>
   </div></div>`;
 };
 // Optional practice stays independent of the training draft.

 // After the gym, use a separate timer. The commute and the timer never earn minutes.
 const WALK_CLOCK='fitnessOS_walk_clock_v1';
 const LIFT_MIN=45,PREP_MIN=10,HOME_BRISK=10,WALK_MIN=HOME_BRISK+10;
 function walkState(){
  const v=ls.get(WALK_CLOCK,null);
  return v?.date===T()?v:null;
 }
 function openHomeWalk(){
  const date=T(),previous=N(dayLog().homeBrisk);
  let timer,state=walkState(),edited=previous!==null,last=-1;
  const stop=()=>clearInterval(timer);
  const body=document.createElement('div');
  body.className='flow-practice';
  openSheet('After the gym',body,stop);
  body.innerHTML=`<div class="practice-card">
   <span class="kicker">Home · ${WALK_MIN} min walk or bike</span>
   <h3 id="walkCue">5 easy · ${HOME_BRISK} brisk · 5 easy</h3>
   <p>Build up gradually. At a brisk pace you can talk, but singing is hard. Finish slowly.</p>
   <button type="button" class="btn primary" id="walkClock">Start ${WALK_MIN}:00</button></div>
   <label class="flow-notes">Actual moderate minutes<input type="number" id="walkMinutes" min="0" max="240" required step="1" inputmode="numeric" placeholder="Already walked? Enter minutes" value="${previous??''}"></label>
   <button type="button" class="btn secondary" id="walkSave">${edited?'Update minutes':'Save minutes'}</button>`;
  const input=$('#walkMinutes'),clock=$('#walkClock');
  input.oninput=()=>{edited=true};
  const tick=()=>{
   if(!state)return;
   const left=Math.max(0,Math.ceil((state.paused??(state.end-Date.now()))/1000));
   const elapsed=WALK_MIN*60-left,phase=left===0?3:left<=300?2:elapsed>=300?1:0;
   if(last!==phase){
    $('#walkCue').textContent=['Start easy','Brisk pace','Cool down','Walk finished'][phase];
    if(last!==-1)buzz(60);
    last=phase;
   }
   if(!edited)input.value=clamp(Math.floor(elapsed/60)-5,0,HOME_BRISK);
   clock.textContent=(state.paused==null?'Pause · ':'Resume · ')+clockText(left);
   if(!left){stop();clock.hidden=true}
  };
  clock.onclick=()=>{
   if(!state)state={date,end:Date.now()+WALK_MIN*60000};
   else if(state.paused==null)state.paused=Math.max(0,state.end-Date.now());
   else{state.end=Date.now()+state.paused;delete state.paused}
   ls.set(WALK_CLOCK,state);tick();
  };
  $('#walkSave').onclick=()=>{
   if(date!==T()){closeSheet(true);return}
   if(!input.reportValidity())return;
   moveSave({},{homeBrisk:+input.value});
   ls.setStr(WALK_CLOCK,'');closeSheet(true);toastSafe('Home cardio saved.');
  };
  timer=setInterval(tick,500);tick();
 }


 function openPractice(){
  const date=T(),body=document.createElement('div');
  let timer,end,remaining=300;
  const stop=()=>clearInterval(timer);
  openSheet('Left-side practice',body,stop);
  const done=practiceDone();
  body.className='flow-practice';
  body.innerHTML=`<div class="practice-card"><span class="kicker" id="sideStep">${done?'Completed today':'5 minutes · Optional'}</span><h3 id="sideDrill">${done?'Practice logged':'One minute per drill'}</h3><p id="sideCue">Use a stable chair and counter. Focus on accuracy. Stop if anything hurts.</p><button class="btn secondary" type="button" id="sideTimer">Start 5:00 timer</button></div>
   <ol>${sideDrills.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol><button type="button" class="btn primary" id="sideSave">${done?'Undo practice':'Practice done'}</button><button type="button" class="flow-link" id="sideDetail">Log individual drills</button>`;
  const update=()=>{
   if(end)remaining=Math.max(0,Math.ceil((end-Date.now())/1000));
   if(!remaining){stop();end=null;$('#sideStep').textContent='5 minutes';$('#sideDrill').textContent='Time’s up';$('#sideCue').textContent='Tap Practice done if you finished all five.';$('#sideTimer').hidden=true;buzz(40);return}
   const i=Math.floor((300-remaining)/60),left=1+(remaining-1)%60;
   $('#sideStep').textContent=`Drill ${i+1} of 5 · ${left}s`;
   $('#sideDrill').textContent=sideDrills[i];
   $('#sideCue').textContent=i===1||i===2?'Left hand · Go slowly':(left>40||left<=20?'Left':'Right')+(i===0?' hand':i===4?' support leg':' foot')+' · '+(1+(left-1)%20)+' s';
   $('#sideTimer').textContent=(end?'Pause · ':'Resume · ')+clockText(remaining);
  };
  $('#sideTimer').onclick=()=>{stop();if(end){update();end=null}else{end=Date.now()+remaining*1000;timer=setInterval(update,500)}if(remaining)update()};
  $('#sideSave').onclick=()=>{
   if(date===T())moveSave({},Object.fromEntries(sideDrills.map((_,i)=>['side'+i,!done])));
   closeSheet(true);
  };
  $('#sideDetail').onclick=()=>{closeSheet(true);openMove(dayIdx(),2)};
 }

 function openQuickLog(steps=false){
  const card=$('#quickWeight')&&$('#quickWeight').closest('.today-action-card');
  if(!card){openLegacy('daily','Check-in');return}
  try{const x=dailyFor(T())||{};({quickWeight:'weight',quickSleep:'sleep',quickRhr:'rhr',quickSys:'sys',quickDia:'dia',quickEnergy:'energy',quickSteps:'steps'});Object.entries({quickWeight:'weight',quickSleep:'sleep',quickRhr:'rhr',quickSys:'sys',quickDia:'dia',quickEnergy:'energy',quickSteps:'steps'}).forEach(([id,k])=>{const el=document.getElementById(id);if(el)el.value=x[k]??''})}catch(e){}
  openNode(card,'Quick check-in');
  const optional=$('details.quick-extra',card);
  if(optional)optional.open=steps===true;
  const more=document.createElement('button');more.type='button';more.className='btn secondary';more.textContent='Full check-in (waist, hip, notes, macros)';more.style.marginTop='12px';more.style.width='100%';
  more.onclick=()=>{closeSheet(true);openLegacy('daily','Full check-in')};
  more.id='fullQuick';$('#fullQuick',card)?.remove();(optional||$('#sheetBody')).appendChild(more);
  setTimeout(()=>{const w=$(steps===true?'#quickSteps':'#quickWeight');if(w&&(steps===true||!w.value))w.focus()},120);
 }
 /* Guided routines: one move per step, animated demo, optional hold timer. */
 const ROUTINES={
  posture:{title:'Posture reset',sub:'6–8 min · daily',moves:[
   {name:'Chin tucks',dose:'2 × 8 reps · 3 s hold',cue:'Glide your head straight back to make a gentle double chin. Keep your eyes level, don\'t tip your head down.',reps:8,hold:3},
   {name:'Thoracic extensions',dose:'8 slow reps',cue:'Over a firm chair back or foam roller at mid-back. Support your head and extend through the upper back, not the lower back.',reps:8},
   {name:'Band pull-aparts',dose:'2 × 12 reps',cue:'Light band. Ribs stacked over pelvis, shoulders relaxed, controlled tempo.',reps:12},
   {name:'Wall slides',dose:'2 × 8 reps',cue:'Ribs down. Slide your arms only through a comfortable range; don\'t force shoulders into the wall.',reps:8},
   {name:'Doorway pec stretch',dose:'2 × 20 s per side',cue:'Gentle chest stretch only. Stop if you feel pinching or numbness.',timer:20},
   {name:'Easy lower-back reset',dose:'5 slow breaths',cue:'Lie on your back with knees bent. Relax your belly and let your back settle naturally; don\'t force it flat.',timer:30}
  ]},
  core:{title:'Core stability',sub:'After Upper A, B or C · 2 rounds',moves:[
   {name:'Bird dog',dose:'6 per side · 3 s hold',cue:'Reach long without rotating your pelvis or arching your lower back.',reps:6,hold:3},
   {name:'Modified side plank',dose:'15–20 s per side',cue:'Start from your knees. Stop before your form breaks or symptoms appear.',timer:20},
   {name:'Modified curl-up',dose:'5 reps · 5–8 s hold',cue:'One knee bent, hands under the natural curve of your lower back. Lift head and shoulders slightly; no crunching.',reps:5,hold:6}
  ]}
 };
 let guide={key:'posture',i:0,tick:0};
 function openPosture(key){
  guide={key:ROUTINES[key]?key:'posture',i:0,tick:0};
  const done=(()=>{try{return localStorage.getItem(postureStorageKey())==='1'}catch(e){return false}})();
  const R=ROUTINES[guide.key];
  openSheet(R.title,'<div class="guide"><div class="chips" role="group" aria-label="Routine">'+Object.entries(ROUTINES).map(([k,r])=>'<button type="button" class="chip" data-routine="'+k+'" aria-pressed="'+(k===guide.key)+'">'+esc(r.title)+'</button>').join('')+'</div><div id="guideBody"></div>'+
   (guide.key==='posture'&&done?'<p class="note" style="margin-top:10px">✓ Today\'s reset is already logged.</p>':'')+
   '<details class="workflow-details" style="margin-top:12px"><summary>Desk setup & safety notes</summary><div class="details-body"><ul class="notes"><li>Screen straight ahead with the top near eye level; bring it closer rather than leaning in.</li><li>Elbows close to your sides, forearms and feet supported.</li><li>Every 30–60 minutes: stand, walk 1–2 minutes, look into the distance.</li><li>Stop any move that causes pain, tingling, numbness, weakness or radiating symptoms. Get prompt medical care for new leg weakness, saddle numbness or bladder/bowel changes.</li></ul></div></details></div>',()=>clearInterval(guide.tick));
  renderGuide();
 }
 function renderGuide(){
  const R=ROUTINES[guide.key],m=R.moves[guide.i],last=guide.i===R.moves.length-1,body=$('#guideBody');if(!body)return;
  clearInterval(guide.tick);
  body.innerHTML='<p class="note" style="margin:8px 0">'+esc(R.sub)+'</p><div class="guide-dots">'+R.moves.map((x,i)=>'<button type="button" data-guide-go="'+i+'" class="'+(i===guide.i?'on':i<guide.i?'done':'')+'" aria-label="Step '+(i+1)+': '+esc(x.name)+'"></button>').join('')+'</div>'+
   '<div class="guide-stage">'+DEMO.svg(m.name,{tempo:true})+'<span class="ex-index">'+(guide.i+1)+' / '+R.moves.length+'</span></div>'+
   '<h3 class="guide-title">'+esc(m.name)+'</h3><div class="ex-target"><span class="hl">'+esc(m.dose)+'</span></div><p class="note" style="margin-top:8px">'+esc(m.cue)+'</p>'+
   (m.timer?'<button type="button" class="btn secondary guide-timer" id="guideTimer" aria-live="polite">Start '+m.timer+' s timer</button>':'')+
   '<div class="guide-nav"><button type="button" class="btn secondary" id="guidePrev"'+(guide.i===0?' disabled':'')+'>Back</button><button type="button" class="btn primary" id="guideNext">'+(last?(guide.key==='posture'?'Finish & log reset':'Finish'):'Next move')+'</button></div>';
  if(DEMO.resumeAll)DEMO.resumeAll(body);
 }
 function guideTimer(){
  const R=ROUTINES[guide.key],m=R.moves[guide.i],btn=$('#guideTimer');if(!btn||!m.timer)return;
  clearInterval(guide.tick);let left=m.timer;btn.disabled=true;btn.textContent=left+' s';
  guide.tick=setInterval(()=>{left--;if(!document.body.contains(btn)){clearInterval(guide.tick);return}btn.textContent=left>0?left+' s':'Done ✓';if(left<=0){clearInterval(guide.tick);buzz([80,40,80]);btn.disabled=false;btn.textContent='Repeat '+m.timer+' s timer'}},1000);
 }
 function guideNext(){
  const R=ROUTINES[guide.key];
  if(guide.i<R.moves.length-1){guide.i++;return renderGuide()}
  if(guide.key==='posture'){let done=false;try{done=localStorage.getItem(postureStorageKey())==='1'}catch(e){}if(!done&&typeof togglePostureDone==='function')togglePostureDone();try{if(window.FitnessOSArise)window.FitnessOSArise.render()}catch(e){}}
  else toastSafe('Core stability done. Nice work.');
  confetti();closeSheet();
 }

 /* ------------------------------------------------------------------
    TRAIN — swipeable session player
    ------------------------------------------------------------------ */
 const DRAFT_KEY='fitnessOS_move_draft_v2';
 let train={type:null,date:null,draft:null,page:0};
 function loadDraft(type,date,exercises=sessionExercises(type)){
  const saved=ls.get(DRAFT_KEY+type,null),names=exercises.map(e=>e.name);
  if(saved&&saved.date===date&&saved.ex&&JSON.stringify(saved.names)===JSON.stringify(names))return saved;
  const existing=db.workouts.find(w=>w.date===date&&w.type===type);
  const ex={};
  exercises.forEach((e,i)=>{
   const rec=recommend(e.name,e.reps,type),prev=existing&&existing.exercises&&existing.exercises.find(x=>x.name===e.name);
   const nSets=Math.max(prev?.sets?.length||0,rec.sets??e.sets);
   const old=saved?.date===date?saved.names?.indexOf(e.name):-1;
   if(old>=0&&saved.ex[old]){ex[i]=saved.ex[old];return}
   ex[i]=Array.from({length:nSets},(_,j)=>{const ps=prev&&prev.sets&&prev.sets[j];return ps?{weight:N(ps.weight),reps:N(ps.reps),rir:ps.rir===''||ps.rir==null?null:N(ps.rir),done:true}:{weight:rec.load,reps:rec.targetReps||rec.repsHigh,rir:null,done:false}});
  });
  return {type,date,ex,names,notes:(saved?.date===date?saved.notes:existing?.notes)||'',minutes:N(existing?.minutes)??(moveWeek()<3?20:25),effort:existing?.effort||'Easy'};
 }
 function saveDraft(){ls.set(DRAFT_KEY+train.type,train.draft)}
 renderers.train=function(){
  const date=T();
  if(!train.type||train.date!==date){train.viewDay=null;train.type=db.workouts.find(w=>w.date===date)?.type||sessionTypeFor(date);if(!templates[train.type]&&!/conditioning/i.test(train.type))train.type=/recovery/i.test(train.type)?'Easy conditioning':'Upper A';train.date=date}
  const planned=sessionTypeFor(date);
  // Week strip: Mon–Sun schedule, ticks for done days; tap a day to load its session (logs to today).
  const mon=addDays(date,-dayIdx(date)),short=ty=>/recovery/i.test(ty)?'Rest':/conditioning/i.test(ty)?'Cardio':ty.replace('Upper ','U').replace('Lower ','L');
  const strip=$('#trainChips');strip.className='daypick week-strip';strip.setAttribute('aria-label','This week\'s schedule');
  strip.innerHTML=[0,1,2,3,4,5,6].map(i=>{const d=addDays(mon,i),ty=sessionTypeFor(d),done=db.workouts.find(w=>w.date===d),rest=/recovery/i.test(ty);
   const sel=!rest&&(train.viewDay!=null?train.viewDay===i:(d===date&&ty===train.type));
   return '<button type="button" class="'+(d===date?'today ':'')+(done?'done ':'')+(rest?'rest':'')+'" aria-pressed="'+sel+'" '+(rest?'data-rest-day="1"':'data-type="'+esc(ty)+'" data-view-day="'+i+'"')+' aria-label="'+esc(new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'long'}))+': '+esc(ty)+(done?', done':'')+(d===date?', today':'')+'">'+esc(new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'}))+'<small>'+(done?'✓ ':'')+esc(short(done?done.type:ty))+'</small></button>'}).join('');
  const off=train.type!==planned&&!db.workouts.some(w=>w.date===date);
  let hint=$('#trainHint');if(!hint){hint=document.createElement('p');hint.id='trainHint';hint.className='train-hint';strip.after(hint)}
  hint.hidden=false;
  hint.innerHTML='<button class="mbLink" type="button" id="mbTrain">W'+moveWeek()+' · '+moveNames[moveDay()]+' · 45 min lifting & skills ›</button>'+(off?'Logging for today.':'');
  train.draft=loadDraft(train.type,date);train.page=Math.min(train.page,sessionExercises(train.type).length);
  const pager=$('#pager');
  if(/conditioning/i.test(train.type)){
   pager.innerHTML='<article class="panel cardio"><div class="ex-stage">'+DEMO.svg('Easy conditioning')+'</div><div class="ex-head"><h3>Easy conditioning</h3><div class="ex-target"><span class="hl">20–25 min</span><span>Talk-test pace</span><span>Hip comfortable</span>'+(()=>{const z=hrZone();return z?'<span class="hl">'+z.lo+'–'+z.hi+' bpm</span>':''})()+'</div><p class="ex-note">Brisk walk or bike. You should be able to speak in full sentences. Stop if hip symptoms build.</p></div>'+
    '<div class="set-line" style="grid-template-columns:auto minmax(0,1fr)"><span class="set-no" style="text-align:left">Minutes</span>'+stepper('min',train.draft.minutes,5,'Minutes')+'</div>'+
    '<p class="field-label" id="effortLbl">How did it feel?</p><div class="chips" role="group" aria-labelledby="effortLbl">'+['Easy','Moderate','Hard'].map(e=>'<button type="button" class="chip" data-effort="'+e+'" aria-pressed="'+(train.draft.effort===e)+'">'+e+'</button>').join('')+'</div></article>';
   $('#trainDots').innerHTML='';$('#trainProgress').textContent='Conditioning session';
   return;
  }
  const ex=sessionExercises(train.type);
  pager.innerHTML=ex.map((e,i)=>{
   const rec=recommend(e.name,e.reps,train.type),sets=train.draft.ex[i]||[];
   return '<article class="panel ex-card" data-ex="'+i+'" aria-label="Exercise '+(i+1)+' of '+ex.length+': '+esc(e.name)+'"><div class="ex-stage"><span class="ex-index">'+(i+1)+' / '+ex.length+'</span>'+(rec.source==='claude'?'<span class="ex-src badge claude">Claude plan</span>':'')+(e.name==='Assisted pull-up'?icon('train'):DEMO.svg(e.name,{tempo:true}))+'</div>'+
    '<div class="ex-head"><h3>'+esc(e.name)+'</h3><div class="ex-target"><span class="hl">'+(rec.load!=null?fmt(rec.load,1)+' lb':'Choose load')+'</span><span>'+sets.length+' × '+rec.repsLow+(rec.repsHigh!==rec.repsLow?'–'+rec.repsHigh:'')+' reps</span><span>RIR '+(rec.rir??3)+'</span></div><p class="ex-note">'+esc(rec.note)+'</p></div>'+
    '<div class="set-list">'+sets.map((s,j)=>'<div><div class="set-line'+(s.done?' done':'')+'" data-set="'+j+'"><span class="set-no">'+(j+1)+'</span>'+(e.name==='Assisted pull-up'?'<small>Assisted</small>':stepper('w',s.weight,2.5,'Set '+(j+1)+' weight in pounds','lb'))+stepper('r',s.reps,1,'Set '+(j+1)+' reps')+'<button type="button" class="set-done" aria-pressed="'+s.done+'" aria-label="Mark set '+(j+1)+' done">'+icon('check')+'</button></div><div class="rir" role="group" aria-label="Set '+(j+1)+' reps in reserve"><em>RIR</em>'+[0,1,2,3,4,5].map(r=>'<button type="button" data-rir="'+r+'" aria-pressed="'+(s.rir===r)+'">'+r+(r===5?'+':'')+'</button>').join('')+'</div></div>').join('')+'</div></article>';
  }).join('')+'<article class="panel ex-card" data-ex="notes"><div class="ex-stage wrap-stage">'+icon('edit')+'</div><div class="ex-head"><h3>Wrap up</h3><p class="ex-note">How did it feel? Any hip, back or BP symptoms? This goes to your coach.</p></div><div class="field"><label for="trainNotes">Session notes</label><textarea id="trainNotes" rows="3" placeholder="Felt strong, shoulder fine…">'+esc(train.draft.notes)+'</textarea></div><button type="button" class="btn secondary" id="mbWrap">Cardio finish · log brisk minutes</button></article>';
  $('#trainDots').innerHTML=ex.map((e,i)=>'<button type="button" aria-label="Go to '+esc(e.name)+'" data-go="'+i+'"></button>').join('')+'<button type="button" aria-label="Go to wrap up" data-go="'+ex.length+'"></button>';
  updateDots();
  requestAnimationFrame(()=>{pager.scrollLeft=train.page*pager.clientWidth});
 };
 function stepper(kind,value,step,label,unit){
  const id='st'+Math.random().toString(36).slice(2,8);
  return '<div class="stepper" data-kind="'+kind+'" data-step="'+step+'"><button type="button" data-d="-1" aria-label="Decrease '+esc(label)+'">−</button><label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" type="number" inputmode="decimal" min="0" step="'+step+'" value="'+(value==null?'':value)+'" placeholder="'+(unit||'—')+'"><button type="button" data-d="1" aria-label="Increase '+esc(label)+'">+</button></div>';
 }
 function updateDots(){
  const pager=$('#pager');if(!pager)return;const w=pager.clientWidth||1,page=Math.round(pager.scrollLeft/w);train.page=page;
  const ex=sessionExercises(train.type);
  $$('#trainDots button').forEach((b,i)=>{b.classList.toggle('on',i===page);const sets=train.draft&&train.draft.ex[i];b.classList.toggle('complete',!!(sets&&sets.length&&sets.every(s=>s.done)))});
  const done=ex.filter((e,i)=>(train.draft.ex[i]||[]).every(s=>s.done)).length;
  $('#trainProgress').textContent=page<ex.length?'Exercise '+(page+1)+' of '+ex.length+' · '+done+' complete':'Wrap up · '+done+' of '+ex.length+' complete';
 }
 // Rest timer
 let rest={end:0,total:90,raf:0};
 function startRestPill(sec){
  rest.total=sec;rest.end=Date.now()+sec*1000;
  let pill=$('#restPill');
  if(!pill){pill=document.createElement('div');pill.id='restPill';pill.className='rest-pill';pill.setAttribute('role','timer');pill.setAttribute('aria-live','off');document.body.appendChild(pill)}
  const C=2*Math.PI*16;
  pill.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" stroke="rgba(255,255,255,.12)"/><circle id="restArc" cx="20" cy="20" r="16" stroke="#5fe1c1" stroke-dasharray="'+C+'" stroke-dashoffset="0"/></svg><div><small style="display:block;font-size:10.5px;color:var(--muted);font-weight:700;letter-spacing:.08em">REST</small><strong id="restLeft">'+sec+'s</strong></div><button type="button" data-rest="30">+30s</button><button type="button" data-rest="stop">Skip</button>';
  cancelAnimationFrame(rest.raf);
  const tick=()=>{const left=Math.max(0,rest.end-Date.now()),s=Math.ceil(left/1000);const l=$('#restLeft'),a=$('#restArc');if(!l){return}
   l.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');a.style.strokeDashoffset=C*(1-left/(rest.total*1000));
   if(left<=0){buzz([120,60,120]);if(typeof toast==='function')toast('Rest complete. Next set when ready.');stopRestPill();return}
   rest.raf=requestAnimationFrame(tick)};
  rest.raf=requestAnimationFrame(tick);
 }
 function stopRestPill(){cancelAnimationFrame(rest.raf);const p=$('#restPill');if(p)p.remove()}
 function finishSession(){
  const type=train.type,date=train.date,d=train.draft;
  let record;
  if(/conditioning/i.test(type)){
   if(!Number.isFinite(d.minutes)||d.minutes<=0||d.minutes>240){toastSafe('Enter cardio minutes from 1 to 240.');return}
   record={date,type,minutes:d.minutes,effort:d.effort,exercises:[],notes:('Conditioning '+(d.minutes||0)+' min · '+(d.effort||'Easy')+' effort. '+(d.notes||'')).trim()};
  }else{
   const notesEl=$('#trainNotes');if(notesEl)d.notes=notesEl.value.trim();
   const exercises=sessionExercises(type).map((e,i)=>({name:e.name,sets:(d.ex[i]||[]).filter(s=>s.done&&(s.weight!=null||s.reps!=null)).map(s=>({weight:s.weight==null?'':String(s.weight),reps:s.reps==null?'':String(Math.round(s.reps)),rir:s.rir==null?'':String(s.rir)}))}));
   if(!exercises.some(e=>e.sets.length)&&!d.notes){if(typeof toast==='function')toast('Tick at least one set as done, or add notes, before finishing.');return}
   for(const e of exercises)for(const s of e.sets){if(s.reps!==''&&(Number(s.reps)<1||Number(s.reps)>100)){toast('Check reps for '+e.name+'.');return}if(s.weight!==''&&(Number(s.weight)<0||Number(s.weight)>2000)){toast('Check weight for '+e.name+'.');return}}
   const previous=db.workouts.find(w=>w.date===date&&w.type===type);
   for(const e of previous?.exercises||[])if(!exercises.some(x=>x.name===e.name)&&e.sets?.length)exercises.push(e);
   record={date,type,exercises,notes:d.notes||''};
  }
  commitWorkout(record);
 }
 function commitWorkout(record,day=null){
  const {type,date}=record;
  const prev=db.workouts.filter(w=>w.type===type&&w.date<date).sort((a,b)=>b.date.localeCompare(a.date))[0];
  db.workouts=dedupeWorkoutRecords(db.workouts.filter(w=>!(w.date===date&&w.type===type)).concat([record]));
  const gym=record.effort?{gym:record.effort==='Easy'?0:Math.min(45,record.minutes)}:{};
  moveSave({},day||gym);
  try{localStorage.removeItem(DRAFT_KEY+type)}catch(e){}
  try{if(window.FitnessOSArise)window.FitnessOSArise.render()}catch(e){}
  stopRestPill();
  const vol=w=>w?(w.exercises||[]).reduce((a,e)=>a+(e.sets||[]).reduce((b,s)=>b+(N(s.weight)||0)*(N(s.reps)||0),0),0):0;
  const prs=sessionPRs(record);
  const sets=record.exercises.reduce((a,e)=>a+e.sets.length,0),v=vol(record),pv=vol(prev);
  const delta=pv?Math.round((v-pv)/pv*100):null;
  openSheet('Session saved','<div class="summary-burst"><div class="check">'+icon('check')+'</div><h3 style="margin:6px 0 0;font-size:22px">'+esc(type)+' complete</h3><p class="note">'+esc(new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}))+'</p></div>'+
   (/conditioning/i.test(type)?'<div class="summary-grid"><div><small>Minutes</small><b>'+fmt(record.minutes)+'</b></div><div><small>Effort</small><b>'+esc(record.effort)+'</b></div><div><small>Moderate</small><b>'+fmt((day||gym).gym)+' min</b></div></div>':
   '<div class="summary-grid"><div><small>Sets</small><b>'+sets+'</b></div><div><small>Volume</small><b>'+fmt(v)+' lb</b></div><div><small>vs last</small><b class="'+(delta==null?'':delta>=0?'delta good':'delta bad')+'">'+(delta==null?'First':(delta>=0?'+':'')+delta+'%')+'</b></div></div>')+
   (prs.length?'<div class="panel" style="padding:12px;margin-bottom:12px"><span class="kicker" style="color:var(--amber)">New personal best'+(prs.length>1?'s':'')+'</span><ul class="notes" style="margin-top:6px">'+prs.map(p=>'<li><b>'+esc(p.name)+'</b>: '+fmt(p.w,1)+' lb × '+p.r+' (est. 1-rep max '+p.e1+' lb, +'+p.gain+')</li>').join('')+'</ul></div>':'')+'<p class="note">Your next session targets update automatically'+(coachConfigured()?', and Claude reviews tonight’s summary if the day has enough data.':' from these numbers.')+'</p><button type="button" class="btn primary" style="width:100%;margin-top:14px" data-close-sheet>Done</button>');
  confetti();buzz(40);
  queueCoachUpload();
 }

 /* ------------------------------------------------------------------
    FOOD
    ------------------------------------------------------------------ */
 let foodDay=dayIdx();
 const FOOD_ART=[[/on the rocks|osmow/i,'🥙','#3d3220,#15120c'],[/karahi/i,'🍛','#4a2a16,#1b120c'],[/tikka brunch|lahori/i,'🍢','#4a2618,#1b110c'],[/chilli chicken|hakka/i,'🥡','#4a1f1a,#1b0f0e'],[/burger/i,'🍔','#4a2f1b,#1d1410'],[/wrap|burrito/i,'🌯','#3c3a1f,#16170f'],[/pizza|naan/i,'🍕','#4b2318,#1b1210'],[/taco/i,'🌮','#4a3a16,#1a160c'],[/sushi|salmon/i,'🍣','#43221f,#171012'],[/rice bowl|korean/i,'🍚','#2f3640,#13161b'],[/mac|tenders/i,'🧀','#4a3d12,#1a160a'],[/potato/i,'🥔','#3d3220,#16120c'],[/shawarma|pita/i,'🥙','#3d3220,#15120c'],[/nachos/i,'🧀','#4a3a12,#1a150a'],[/pasta|pesto/i,'🍝','#2e3f22,#121a0e'],[/caesar/i,'🥗','#24402a,#0e1a12'],[/smoothie/i,'🥤','#3b2a40,#161019'],[/quesadilla/i,'🫓','#46361a,#19140b'],[/muffin|egg/i,'🍳','#463d1a,#19160b'],[/turkey|plate|crackers/i,'🧺','#3f2e22,#17110d'],[/pineapple/i,'🍍','#46401a,#19170b'],[/banana/i,'🍌','#46431a,#19180b'],[/oats/i,'🥣','#3a3226,#15120e'],[/parfait|yogurt|berry/i,'🫐','#2c2d4a,#111220']];
 const OUT_BG={Vietnamese:'#2d3a24,#11160e',Thai:'#4a3416,#1a130b','Japanese BBQ':'#4a2016,#1a0f0b',Japanese:'#43221f,#171012',Korean:'#4a1f24,#1a0e10',Greek:'#1f3446,#0d141b','Portuguese-style':'#4a2a16,#1b120c','Middle Eastern':'#3d3220,#15120c',Mexican:'#4a3a16,#1a160c',Pakistani:'#4a2a16,#1b120c','Indo-Chinese':'#4a1f1a,#1b0f0e'};
 function foodArt(name){const dish=String(name).split(' · ').pop(),o=window.FitnessRecipes&&FitnessRecipes.outOptions().find(x=>x.name===dish);if(o){const [a,b]=(OUT_BG[o.cuisine]||'#25313b,#10161c').split(',');return {emoji:o.emoji,bg:'linear-gradient(135deg,'+a+','+b+')'}}
  const f=FOOD_ART.find(([re])=>re.test(name))||[null,'🍽️','#25313b,#10161c'];const [a,b]=f[2].split(',');return {emoji:f[1],bg:'linear-gradient(135deg,'+a+','+b+')'}}
 renderers.food=function(){
  const state=mealState(),td=dayIdx(),t=targets();
  $('#dayPick').innerHTML=nutritionPlan.map((d,i)=>{const done=d.meals.filter((m,mi)=>mealDone(state,i,mi)).length;return '<button type="button" class="'+(i===td?'today':'')+'" aria-pressed="'+(i===foodDay)+'" data-day="'+i+'" aria-label="'+esc(d.day)+(i===td?' (today)':'')+', '+done+' of 4 meals">'+esc(d.day.slice(0,3))+'<small>'+new Date(nutritionWeekDate(i)+'T12:00:00').getDate()+'</small><span class="done-dot"><i style="width:'+(done/4*100)+'%"></i></span></button>'}).join('');
  const day=nutritionPlan[foodDay];let k=0,p=0,c=0,fat=0;
  day.meals.forEach((m,mi)=>{if(mealDone(state,foodDay,mi)){k+=m[2];p+=m[3];c+=m[4];fat+=m[5]}});
  try{const ex=window.FitnessOSExtras&&FitnessOSExtras.extraTotals(nutritionWeekDate(foodDay));if(ex&&ex.n){k+=Math.round(ex.k);p+=Math.round(ex.p);c+=Math.round(ex.c);fat+=Math.round(ex.f)}}catch(e){}
  const C=2*Math.PI*40,kp=clamp(k/t.calories,0,1);
  $('#kcalRing').innerHTML='<svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="40" stroke="rgba(255,255,255,.08)" stroke-width="9" fill="none"/><circle class="arc" cx="46" cy="46" r="40" stroke="url(#kg)" stroke-width="9" fill="none" stroke-dasharray="'+C+'" stroke-dashoffset="'+C+'" data-to="'+(C*(1-kp))+'"/><defs><linearGradient id="kg"><stop offset="0" stop-color="#b9f26e"/><stop offset="1" stop-color="#5fe1c1"/></linearGradient></defs></svg><div><strong>'+fmt(k)+'</strong><small>of '+fmt(t.calories)+' kcal</small></div>';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const a=$('#kcalRing .arc');if(a)a.style.strokeDashoffset=a.dataset.to}));
  const bar=(l,v,g,col)=>'<div class="macro-bar"><span>'+l+'</span><span class="minibar" style="--tile-c:'+col+'"><i style="width:'+Math.round(clamp(g?v/g:0,0,1)*100)+'%"></i></span><b>'+v+(g?' / '+g:'')+' g</b></div>';
  const leftMeals=day.meals.filter((m,mi)=>!mealDone(state,foodDay,mi)).length,pLeft=Math.max(0,t.protein-p);
  $('#macroBars').innerHTML=bar('Protein',p,t.protein,'var(--ring-3)')+bar('Carbs',c,250,'var(--ring-2)')+bar('Fat',fat,80,'var(--ring-4)')+(foodDay===td?'<button type="button" class="pace-line" id="paceBtn">'+(pLeft?'<b>'+pLeft+' g</b> protein to go'+(leftMeals?' · ~'+Math.round(pLeft/leftMeals)+' g per meal left':' · add a booster')+' ›':'✓ Protein target hit')+'</button>':'');
  const pb=$('#paceBtn');if(pb)pb.onclick=openProtein;
  $('#macroPanel').setAttribute('aria-label',day.day+': '+k+' of '+t.calories+' kcal, '+p+' g protein');
  $('#meals').innerHTML=day.meals.map((m,mi)=>{const done=mealDone(state,foodDay,mi),[kind,name]=m[0].split(' · '),art=foodArt(m[0]);

   const label=esc(name||m[0]),out=window.FitnessRecipes?.get(name||'')?.out;
   return `<article class="panel meal-line" style="--art:${art.bg}">
    <button type="button" class="meal-open" data-recipe="${mi}" aria-label="${out?'Order details':'Recipe'} for ${label}">
     <span class="meal-art" aria-hidden="true"><span>${art.emoji}</span></span>
     <span class="meal-copy"><b>${label}</b><small>${m[2]} kcal · ${m[3]} g protein · ${out?'Order':'Recipe'} ›</small></span>
    </button>
    <button type="button" class="swap-link" data-swap-open="${mi}" aria-label="Swap ${label}">Swap</button>
    <button type="button" class="eat" data-eat="${mi}" aria-label="Mark ${label} eaten" aria-pressed="${done}">${icon('check')}</button>
   </article>`;

  }).join('');
 };
 function openRecipe(mi){
  const m=nutritionPlan[foodDay].meals[mi],name=m[0].split(' · ')[1]||m[0],kind=m[0].split(' · ')[0],art=foodArt(m[0]);
  const R=window.FitnessRecipes&&FitnessRecipes.get(name),steps=(recipeSteps[foodDay]&&recipeSteps[foodDay][mi])||[];
  const macros='<div class="meal-macros recipe-macros"><span><b>'+m[2]+'</b> kcal</span><span><b>'+m[3]+' g</b> protein</span><span><b>'+m[4]+' g</b> carbs</span><span><b>'+m[5]+' g</b> fat</span></div>';
  const done=mealDone(mealState(),foodDay,mi);
  let body;
  if(R&&R.out){
   const o=R.out,alts=FitnessRecipes.alts(name);
   body='<div class="recipe-hero" style="--art:'+art.bg+'">'+art.emoji+'</div>'+
    '<div class="out-head"><div><b>'+esc(o.place)+'</b><small>'+esc(o.area)+' · '+esc(o.hours)+'</small></div><a class="btn" href="'+esc(o.map)+'" target="_blank" rel="noopener">'+'<span>Directions</span>'+icon('chev')+'</a></div>'+
    macros+'<p class="note recipe-est">Estimated for the order below. Restaurant portions vary, so treat it as a ballpark.</p>'+
    '<h3 class="recipe-h">What to order</h3><ul class="order-list">'+o.order.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+
    '<h3 class="recipe-h">Skip</h3><p class="note">'+esc(o.skip)+'</p>'+
    (alts.length?'<h3 class="recipe-h">If it’s busy or closed</h3><div class="alt-list">'+alts.map(a=>'<a class="alt" href="'+esc(a[2])+'" target="_blank" rel="noopener"><b>'+esc(a[0])+'</b><small>'+esc(a[1])+'</small></a>').join('')+'</div>':'')+
    '<p class="note" style="font-size:12px;margin-top:12px">Your snacks still count today: they keep protein on track around the meals out.</p>';
  }else if(R){
   body='<div class="recipe-hero" style="--art:'+art.bg+'">'+art.emoji+'</div>'+macros+
    '<div class="recipe-meta"><span>'+icon('clock')+esc(R.time)+'</span><span>Serves 1</span></div>'+
    '<h3 class="recipe-h">Ingredients</h3><ul class="ing-list">'+R.ing.map(([a,b])=>'<li><span class="amt">'+esc(a)+'</span><span>'+esc(b)+'</span></li>').join('')+'</ul>'+
    '<h3 class="recipe-h">Method</h3><ol class="recipe-steps">'+R.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+
    (R.tip?'<p class="recipe-tip"><b>Tip</b> '+esc(R.tip)+'</p>':'');
  }else{
   body='<div class="recipe-hero" style="--art:'+art.bg+'">'+art.emoji+'</div>'+macros+'<p class="note"><b>Ingredients:</b> '+esc(m[1])+'</p><ol class="recipe-steps">'+steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>';
  }
  openSheet((R&&R.out?kind+': ':'')+name,body+'<button type="button" class="btn primary" style="width:100%;margin-top:18px" data-eat-sheet="'+mi+'">'+(done?'✓ Eaten · undo':(R&&R.out?'Mark as eaten out':'Mark as eaten'))+'</button>');
 }
 function toggleEat(mi){
  const date=nutritionWeekDate(foodDay),key=nutritionMealKey(date,foodDay,mi),state=mealState();
  const now=!mealDone(state,foodDay,mi);
  if(!now&&state['m'+foodDay+'_'+mi]){const s=mealState();delete s['m'+foodDay+'_'+mi];setNutritionState(s)}
  toggleMeal(key,now);
  try{if(typeof renderNutrition==='function')renderNutrition();if(window.FitnessOSArise)window.FitnessOSArise.render()}catch(e){}
  if(now){buzz(25);const s=mealState(),all=nutritionPlan[foodDay].meals.every((m,i)=>mealDone(s,foodDay,i));if(all)confetti()}
  renderers.food();queueCoachUpload();
 }

 /* ------------------------------------------------------------------
    TRENDS
    ------------------------------------------------------------------ */
 renderers.trends=function(){
  setSubtitle('trends');
  const M=METRICS[chartState.metric];
  $('#metricChips').innerHTML=Object.entries(METRICS).map(([k,m])=>'<button type="button" class="chip" data-metric-chip="'+k+'" aria-pressed="'+(k===chartState.metric)+'">'+esc(m.label)+'</button>').join('');
  $$('#rangeSeg button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.range)===chartState.range)));
  const from=chartState.range>0?addDays(T(),-(chartState.range-1)):'0000-01-01';
  if(M.kind==='muscles')return renderMuscles();
  const lifts=liftNames();if(chartState.metric==='strength'&&!lifts.includes(chartState.lift))chartState.lift=lifts[0];
  const data=metricData(chartState.metric,from);
  const last=data[data.length-1],firstP=data[0];
  if(chartState.metric==='strength'){$('#chartLabel').innerHTML='<select id="liftPick" class="lift-pick" aria-label="Exercise">'+(lifts.length?lifts.map(n=>'<option'+(n===chartState.lift?' selected':'')+'>'+esc(n)+'</option>').join(''):'<option>No lifts logged yet</option>')+'</select> <small>est. 1-rep max</small>';const lp=$('#liftPick');if(lp)lp.onchange=()=>{chartState.lift=lp.value;renderers.trends()}}
  else $('#chartLabel').textContent=M.label;
  $('#chartValue').innerHTML=last?esc(fmt(last.v,M.dec))+(M.key2?'/'+esc(fmt(last.v2)):'')+'<small>'+esc(M.unit)+'</small>':'—';
  let dtxt='',cls='flat';
  if(last&&firstP&&data.length>1){const d=last.v-firstP.v;cls=Math.abs(d)<1e-9?'flat':(d<0)===!!M.lowerBetter?'good':'bad';dtxt=(d>0?'▲ ':d<0?'▼ ':'')+fmt(Math.abs(d),M.dec)+' '+M.unit+' over range'}
  $('#chartDelta').className='delta '+cls;$('#chartDelta').textContent=dtxt;
  const box=$('#chartBox');box.dataset.metric=chartState.metric;drawChart(box,data,M);
  const vals=data.map(p=>p.v),avg=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null;
  const best=vals.length?(M.lowerBetter?Math.min(...vals):Math.max(...vals)):null;
  if(chartState.metric==='weight'){const pj=projection();let a='—',b='—';if(pj&&pj.reached){a='Goal hit';b=fmt(pj.perWeek,1)+' lb/wk'}else if(pj&&pj.stalled){a='Flat';b='+2k steps/day'}else if(pj){a=monthYear(pj.eta);b=fmt(pj.perWeek,1)+' lb/wk'}
   $('#stat3').innerHTML='<div class="panel"><small>'+goalWeight()+' lb by</small><b>'+esc(a)+'</b></div><div class="panel"><small>Pace (28 days)</small><b>'+esc(b)+'</b></div><div class="panel"><small>+2k steps/day</small><b>'+(pj&&pj.soonerWeeks?pj.soonerWeeks+' wk sooner':'—')+'</b></div>';return}
  $('#stat3').innerHTML='<div class="panel"><small>Average</small><b>'+fmt(avg,M.dec)+'</b></div><div class="panel"><small>'+(M.lowerBetter?'Lowest':'Best')+'</small><b>'+fmt(best,M.dec)+'</b></div><div class="panel"><small>Entries</small><b>'+data.length+'</b></div>';
 };
 function liftNames(){const c={};db.workouts.forEach(w=>(w.exercises||[]).forEach(e=>{if(e&&e.name&&(e.sets||[]).some(s=>N(s&&s.weight)>0))c[e.name]=(c[e.name]||0)+1}));return Object.keys(c).sort((a,b)=>c[b]-c[a])}
 function renderMuscles(){
  const t=T(),mon=addDays(t,-dayIdx(t)),cur=muscleSets(mon,t),prev=muscleSets(addDays(mon,-7),addDays(mon,-1));
  const total=Object.values(cur).reduce((a,b)=>a+b,0);
  $('#chartLabel').textContent='Hard sets this week';
  $('#chartValue').innerHTML=total+'<small>sets</small>';
  $('#chartDelta').className='delta flat';$('#chartDelta').textContent='This week vs last week';
  const max=Math.max(12,...Object.values(cur),...Object.values(prev));
  $('#chartBox').innerHTML='<div class="muscle-bars">'+Object.keys(cur).map(m=>{const v=cur[m],p=prev[m],col='var(--ring-2)';return '<div class="mrow"><span>'+esc(m)+'</span><span class="mtrack"><i style="width:'+Math.round(v/max*100)+'%;background:'+col+'"></i><em style="left:'+Math.round(10/max*100)+'%"></em></span><b>'+v+'<small> / last '+p+'</small></b></div>'}).join('')+'</div>';
  $('#stat3').innerHTML='<div class="panel"><small>Total sets</small><b>'+total+'</b></div><div class="panel"><small>Last week</small><b>'+Object.values(prev).reduce((a,b)=>a+b,0)+'</b></div><div class="panel"><small>Active groups</small><b>'+Object.values(cur).filter(v=>v>0).length+'</b></div>';
 }
 let resizeT=0;
 const ro=window.ResizeObserver?new ResizeObserver(()=>{clearTimeout(resizeT);resizeT=setTimeout(()=>{if(current==='trends'&&METRICS[chartState.metric].kind!=='muscles'){const M=METRICS[chartState.metric],from=chartState.range>0?addDays(T(),-(chartState.range-1)):'0000-01-01';drawChart($('#chartBox'),metricData(chartState.metric,from),M)}},80)}):null;

 /* Weekly recap: this week (Mon–Sun) vs last week, shareable as an image. */
 function weekStats(offset){
  const t=T(),mon=addDays(t,-dayIdx(t)+offset*7),sun=addDays(mon,6),pm=addDays(mon,-7);
  const inR=(d,a,b)=>d>=a&&d<=b,days=db.daily.filter(x=>inR(x.date,mon,sun)),prev=db.daily.filter(x=>inR(x.date,pm,addDays(mon,-1)));
  const avg=(a,k)=>{const v=a.map(x=>N(x[k])).filter(v=>v!==null);return v.length?v.reduce((p,c)=>p+c,0)/v.length:null};
  const ws=db.workouts.filter(w=>inR(w.date,mon,sun)),vol=a=>a.reduce((n,w)=>n+(w.exercises||[]).reduce((m,e)=>m+(e.sets||[]).reduce((q,s)=>q+(N(s&&s.weight)||0)*(N(s&&s.reps)||0),0),0),0);
  const pws=db.workouts.filter(w=>inR(w.date,pm,addDays(mon,-1)));
  let meals=0;const st=mealState();for(let i=0;i<7;i++){const d=addDays(mon,i);nutritionPlan[i].meals.forEach((m,mi)=>{if(st[nutritionMealKey(d,i,mi)]===true)meals++})}
  const w1=avg(days,'weight'),w0=avg(prev,'weight');
  return {mon,sun,checkins:days.filter(x=>N(x.weight)!==null||N(x.sleep)!==null).length,strength:ws.filter(w=>templates[w.type]).length,cardio:moveTotal(mon),meals,sleep:avg(days,'sleep'),steps:avg(days,'steps'),weight:w1,weightDelta:w1!=null&&w0!=null?w1-w0:null,volume:vol(ws),volumeDelta:vol(pws)?Math.round((vol(ws)-vol(pws))/vol(pws)*100):null};
 }
 function openRecap(offset){
  offset=offset||0;const w=weekStats(offset),p=storedPlan(),wk=p&&p.weekly;
  const range=new Date(w.mon+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})+' – '+new Date(w.sun+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
  const cell=(l,v,s)=>'<div><small>'+l+'</small><b>'+v+'</b>'+(s?'<small>'+s+'</small>':'')+'</div>';
  openSheet(offset?'Last week':'This week','<p class="note" style="margin-bottom:6px">'+esc(range)+'</p><div class="summary-grid">'+
   cell('Strength',w.strength+' / 5')+cell('Moderate cardio',w.cardio+' min')+cell('Check-ins',w.checkins+' / 7')+
   cell('Meals',w.meals+' / 28')+cell('Avg sleep',fmt(w.sleep,1)+' h')+cell('Avg steps',fmt(w.steps))+
   cell('Weight',fmt(w.weight,1)+' lb',w.weightDelta==null?'':(w.weightDelta<=0?'▼ ':'▲ ')+fmt(Math.abs(w.weightDelta),1)+' vs last week')+cell('Volume',fmt(w.volume)+' lb',w.volumeDelta==null?'':(w.volumeDelta>=0?'+':'')+w.volumeDelta+'%')+cell('Rank',rankInfo().rank+' · '+fmt(rankInfo().xp)+' XP')+'</div>'+
   (wk?'<div class="panel" style="padding:12px;margin-bottom:12px"><span class="badge claude">Claude · weekly review</span><p class="note" style="color:var(--text);margin-top:6px">'+esc(wk.headline)+'</p>'+(wk.wins.length?'<ul class="notes" style="margin-top:6px">'+wk.wins.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(wk.focus.length?'<p class="note" style="margin-top:6px"><b>Focus next week:</b> '+esc(wk.focus.join(' · '))+'</p>':'')+'</div>':'')+
   '<div class="actions" style="margin-top:0"><button type="button" class="btn primary" id="recapShare">Share as image</button><button type="button" class="btn secondary" data-recap="'+(offset?0:-1)+'">'+(offset?'This week':'Last week')+'</button></div>');
  $('#recapShare').onclick=()=>shareRecap(w,range);
 }
 function shareRecap(w,range){
  const c=document.createElement('canvas'),W=1080,H=1350;c.width=W;c.height=H;const g=c.getContext('2d');
  const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#15222b');bg.addColorStop(1,'#090e15');g.fillStyle=bg;g.fillRect(0,0,W,H);
  const glow=g.createRadialGradient(880,160,10,880,160,520);glow.addColorStop(0,'rgba(185,242,110,.25)');glow.addColorStop(1,'rgba(185,242,110,0)');g.fillStyle=glow;g.fillRect(0,0,W,H);
  g.fillStyle='#b9f26e';g.font='800 40px system-ui,sans-serif';g.fillText('FITNESS OS · WEEKLY RECAP',80,130);
  g.fillStyle='#f2f6f8';g.font='800 84px system-ui,sans-serif';g.fillText(range,80,240);
  const items=[['Strength sessions',w.strength+'/5'],['Moderate cardio',w.cardio+' min'],['Check-ins',w.checkins+'/7'],['Planned meals',w.meals+'/28'],['Average sleep',fmt(w.sleep,1)+' h'],['Average steps',fmt(w.steps)],['Weight',w.weight==null?'—':fmt(w.weight,1)+' lb'+(w.weightDelta==null?'':'  '+(w.weightDelta<=0?'▼':'▲')+fmt(Math.abs(w.weightDelta),1))],['Training volume',fmt(w.volume)+' lb'+(w.volumeDelta==null?'':'  '+(w.volumeDelta>=0?'+':'')+w.volumeDelta+'%')]];
  items.forEach(([l,v],i)=>{const x=80+(i%2)*470,y=340+Math.floor(i/2)*210;g.fillStyle='rgba(255,255,255,.06)';g.beginPath();g.roundRect(x,y,440,180,28);g.fill();g.fillStyle='#8697a6';g.font='600 34px system-ui,sans-serif';g.fillText(l,x+32,y+62);g.fillStyle='#f2f6f8';g.font='800 56px system-ui,sans-serif';g.fillText(v,x+32,y+140)});
  g.fillStyle='#8697a6';g.font='600 30px system-ui,sans-serif';g.fillText('Hunter rank '+rankInfo().rank+' · '+fmt(rankInfo().xp)+' XP',80,1270);
  c.toBlob(async b=>{if(!b)return;const file=new File([b],'fitness-os-week-'+w.mon+'.png',{type:'image/png'});
   if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Fitness OS weekly recap'});return}catch(e){if(e&&e.name==='AbortError')return}}
   const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)},'image/png');
 }

 /* Meal swaps: replace a planned slot with another meal of the same kind. Stored and synced. */
 const SWAP_KEY='fitnessOS_meal_swaps_v1';
 const ORIGINAL_PLAN=JSON.parse(JSON.stringify(nutritionPlan)),ORIGINAL_STEPS=JSON.parse(JSON.stringify(recipeSteps));
 const kindOf=m=>{const k=(m[0].split(' · ')[0]||'').replace(/\s*\d+$/,'');return / out$/i.test(k)?'Out':k};
 const outOption=name=>window.FitnessRecipes&&FitnessRecipes.outOptions().find(o=>o.name===name);
 function applySwaps(){
  const sw=ls.get(SWAP_KEY,{});
  ORIGINAL_PLAN.forEach((d,di)=>d.meals.forEach((m,mi)=>{
   const pick=sw[di+'_'+mi];let src=m,steps=ORIGINAL_STEPS[di][mi];
   if(typeof pick==='string'&&pick.startsWith('out:')&&outOption(pick.slice(4))){const o=outOption(pick.slice(4));src=[m[0].split(' · ')[0]+' · '+o.name,o.desc,o.k,o.p,o.c,o.f];steps=['Order: see the card for what to get.']}
   else if(Array.isArray(pick)&&ORIGINAL_PLAN[pick[0]]&&ORIGINAL_PLAN[pick[0]].meals[pick[1]]){const o=ORIGINAL_PLAN[pick[0]].meals[pick[1]];src=[m[0].split(' · ')[0]+' · '+(o[0].split(' · ')[1]||o[0]),o[1],o[2],o[3],o[4],o[5]];steps=ORIGINAL_STEPS[pick[0]][pick[1]]}
   nutritionPlan[di].meals[mi]=JSON.parse(JSON.stringify(src));recipeSteps[di][mi]=JSON.parse(JSON.stringify(steps));
  }));
 }
 function openOutSwap(mi){
  const cur=nutritionPlan[foodDay].meals[mi],curName=cur[0].split(' · ')[1]||cur[0],orig=ORIGINAL_PLAN[foodDay].meals[mi][0].split(' · ')[1];
  const all=FitnessRecipes.outOptions().filter(o=>o.name!==curName),cuisines=['All',...new Set(all.map(o=>o.cuisine))];
  const sw=ls.get(SWAP_KEY,{}),swapped=!!sw[foodDay+'_'+mi];let filter='All';
  const rows=()=>all.filter(o=>filter==='All'||o.cuisine===filter).map(o=>{const dk=o.k-cur[2],dp=o.p-cur[3],art=foodArt(o.name);return '<button type="button" class="plan-row tap" data-out="'+esc(o.name)+'" style="text-align:left;color:var(--text);width:100%"><span class="mini" style="font-size:26px;display:grid;place-items:center;background:'+art.bg+'">'+o.emoji+'</span><span><b>'+esc(o.name)+'</b><small>'+esc(o.cuisine)+' · '+esc(o.area)+'</small><small>'+o.k+' kcal · P '+o.p+' · C '+o.c+' · F '+o.f+'</small></span><span class="load" style="color:'+(dk<=0?'var(--accent-2)':'var(--amber)')+'">'+(dk>=0?'+':'')+dk+'<small>kcal</small></span></button>'}).join('');
  openSheet('Eat out instead','<p class="note">Pick any spot for '+esc(nutritionPlan[foodDay].day)+' '+esc((cur[0].split(' · ')[0]||'').toLowerCase())+'. Calorie difference is vs. <b>'+esc(curName)+'</b>. All chicken, fish or seafood.</p><div class="chips cuisine-chips" role="group" aria-label="Cuisine">'+cuisines.map(c=>'<button type="button" class="chip" data-cuisine="'+esc(c)+'" aria-pressed="'+(c==='All')+'">'+esc(c)+'</button>').join('')+'</div><div class="plan-list" id="outRows" style="margin-top:10px">'+rows()+'</div>'+(swapped?'<button type="button" class="btn secondary" style="width:100%;margin-top:12px" data-out-reset="1">Back to '+esc(orig)+'</button>':''));
  const body=$('#sheetBody');
  const bindRows=()=>$$('[data-out]',body).forEach(b=>b.onclick=()=>{const s2=ls.get(SWAP_KEY,{}),k=foodDay+'_'+mi;if(b.dataset.out===orig)delete s2[k];else s2[k]='out:'+b.dataset.out;ls.set(SWAP_KEY,s2);afterSwap()});
  $$('[data-cuisine]',body).forEach(c=>c.onclick=()=>{filter=c.dataset.cuisine;$$('[data-cuisine]',body).forEach(x=>x.setAttribute('aria-pressed',String(x===c)));$('#outRows').innerHTML=rows();bindRows()});
  bindRows();
  const r=$('[data-out-reset]',body);if(r)r.onclick=()=>{const s2=ls.get(SWAP_KEY,{});delete s2[foodDay+'_'+mi];ls.set(SWAP_KEY,s2);afterSwap()};
 }
 function afterSwap(){
  applySwaps();
  try{const date=nutritionWeekDate(foodDay);syncNutritionDay(foodDay,date,getNutritionState());if(typeof renderNutrition==='function')renderNutrition()}catch(e){}
  closeSheet();renderers.food();toastSafe('Meal swapped.');
 }
 function openSwap(mi){
  if(kindOf(ORIGINAL_PLAN[foodDay].meals[mi])==='Out'&&window.FitnessRecipes)return openOutSwap(mi);
  const cur=nutritionPlan[foodDay].meals[mi],kind=kindOf(ORIGINAL_PLAN[foodDay].meals[mi]),seen=new Set(),opts=[];
  ORIGINAL_PLAN.forEach((d,di)=>d.meals.forEach((m,mj)=>{const nm=m[0].split(' · ')[1]||m[0];if(kindOf(m)!==kind||seen.has(nm))return;seen.add(nm);opts.push({di,mj,m,nm})}));
  const curName=cur[0].split(' · ')[1]||cur[0];
  const sw=ls.get(SWAP_KEY,{}),swapped=!!sw[foodDay+'_'+mi];
  openSheet('Swap '+(cur[0].split(' · ')[0]||'meal'),'<p class="note">Pick a replacement for <b>'+esc(curName)+'</b> on '+esc(nutritionPlan[foodDay].day)+'s. Differences are vs. the current meal.</p><div class="plan-list" style="margin-top:10px">'+opts.filter(o=>o.nm!==curName).map(o=>{const dk=o.m[2]-cur[2],dp=o.m[3]-cur[3],art=foodArt(o.m[0]);return '<button type="button" class="plan-row tap" data-swap="'+o.di+'_'+o.mj+'" style="text-align:left;color:var(--text);width:100%"><span class="mini" style="font-size:26px;display:grid;place-items:center">'+art.emoji+'</span><span><b>'+esc(o.nm)+'</b><small>'+o.m[2]+' kcal · P '+o.m[3]+' · C '+o.m[4]+' · F '+o.m[5]+'</small></span><span class="load" style="color:'+(dp>=0?'var(--accent-2)':'var(--amber)')+'">'+(dp>=0?'+':'')+dp+' g<small>'+(dk>=0?'+':'')+dk+' kcal</small></span></button>'}).join('')+'</div>'+(swapped?'<button type="button" class="btn secondary" style="width:100%;margin-top:12px" data-swap="reset">Restore original meal</button>':''));
  $$('[data-swap]',$('#sheetBody')).forEach(b=>b.onclick=()=>{
   const s2=ls.get(SWAP_KEY,{}),k=foodDay+'_'+mi;
   if(b.dataset.swap==='reset')delete s2[k];else{const [a,c]=b.dataset.swap.split('_').map(Number);if(a===foodDay&&c===mi)delete s2[k];else s2[k]=[a,c]}
   ls.set(SWAP_KEY,s2);applySwaps();
   try{const date=nutritionWeekDate(foodDay);syncNutritionDay(foodDay,date,getNutritionState());if(typeof renderNutrition==='function')renderNutrition()}catch(e){}
   closeSheet();renderers.food();toastSafe('Meal swapped.');
  });
 }
 applySwaps();try{if(typeof renderNutrition==='function')renderNutrition()}catch(e){}

 /* ------------------------------------------------------------------
    COACH — Claude daily review loop
    ------------------------------------------------------------------ */
 const TOKEN_KEY='fos_coach_app_token';            // not prefixed: never exported or synced (Worker-issued app key)
 const META_KEY='fitnessOS_coach_meta_v1';
 const URL_KEY='fitnessOS_sync_worker_url';         // shared with private cloud sync, excluded from snapshots
 function coachUrl(){const u=ls.str(URL_KEY).trim().replace(/\/+$/,'');return /^https:\/\/[a-z0-9.-]+(:\d+)?(\/.*)?$/i.test(u)?u:''}
 function coachToken(){return ls.str(TOKEN_KEY)}
 function coachConfigured(){return !!(coachUrl()&&coachToken().length>=32)}
 function sufficiency(date){
  const rec=dailyFor(date)||{},state=mealState(),di=dayIdx(date);
  const checkin=N(rec.weight)!==null||N(rec.sleep)!==null;
  const workout=db.workouts.some(w=>w.date===date);
  const meals=nutritionPlan[di].meals.filter((m,mi)=>{const k=nutritionMealKey(nutritionWeekDate(di),di,mi);return state[k]===true}).length;
  const steps=N(rec.steps)||0;
  const ok=checkin&&(workout||meals>=2||steps>=5000);
  return {ok,checkin,workout,meals,steps,reason:ok?'Enough data for a review':!checkin?'Log weight or sleep':'Log a session, 2+ meals or 5,000+ steps'};
 }
 function buildSummary(){
  const date=T(),from=addDays(date,-13),suf=sufficiency(date),t=targets();
  const pick=x=>{const o={date:x.date};['weight','waist','sleep','rhr','sys','dia','hip','energy','steps','calories','protein','carbs','fat','water'].forEach(k=>{const v=N(x[k]);if(v!==null)o[k]=v});if(typeof x.notes==='string'&&x.notes.trim())o.notes=x.notes.trim().slice(0,280);return o};
  const tomorrow=addDays(date,1),nextType=plannedType(tomorrow);
  const nextStrength=(()=>{for(let i=1;i<=7;i++){const ty=plannedType(addDays(date,i));if(templates[ty])return {date:addDays(date,i),type:ty}}return null})();
  return {
   schema:SUMMARY_SCHEMA,date,generatedAt:new Date().toISOString(),app:'fitness-os-v8',
   sufficient:suf.ok,sufficiency:suf,
   profile:{startWeight:N(db.profile.startWeight),startWaist:N(db.profile.startWaist),goalWeight:N(db.profile.target),targets:t,units:{weight:'lb',waist:'in'}},
   context:'Vyvanse 50 mg at 9 AM; training ~7:30 PM; 5 gym days/week; no red meat (chicken, fish, eggs). Significant bilateral hip stiffness. Move Better 8 weeks. Fat loss, full-body mobility and bilateral control. Mon–Fri upper/lower rotation. Before leaving, 10 min easy movement and mobility. Reserve the entire 45 min in the gym for lifting, including light rehearsal sets, 2 working sets per movement at RIR 3 or more and rests. Friday lighter, RIR 4. Separate 20 min walk at home after the gym. Skills are preparatory only. No inversions, flips, max efforts or breath holding. Skip legs during hip flares or when disabled. Monitor BP.',
   moveBetter:{week:moveWeek(),moderateMinutes:moveTotal(),legMachines:legMachinesEnabled()&&!hipFlare(),squatLevel:movePlan().level||0},
   weeklyPlan:WEEK_PLAN,
   templates:Object.fromEntries(Object.keys(templates).map(k=>[k,sessionExercises(k)])),
   last14Days:db.daily.filter(x=>x.date>=from&&x.date<=date).map(pick),
   recentWorkouts:db.workouts.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10).map(w=>({date:w.date,type:w.type,notes:(w.notes||'').slice(0,280),exercises:(w.exercises||[]).map(e=>({name:e.name,sets:(e.sets||[]).filter(s=>s&&typeof s==='object').map(s=>({weight:N(s.weight),reps:N(s.reps),rir:s.rir===''||s.rir==null?null:N(s.rir)}))}))})),
   todayMeals:sufficiency(date).meals,
   rulesSuggestion:nextStrength?{forDate:nextStrength.date,type:nextStrength.type,exercises:sessionExercises(nextStrength.type).map(e=>{const r=recommend(e.name,e.reps,nextStrength.type);return {name:e.name,sets:r.sets??e.sets,repsLow:r.repsLow,repsHigh:r.repsHigh,load:r.load,rir:r.rir,why:r.note}})}:null,
   tomorrow:{date:tomorrow,plannedType:nextType},
   currentPlan:storedPlan(),
   signals:signals(),
   readiness:readiness(),hipFlare:hipFlare(),stepFloor:stepFloor(),
   programWeek:programWeek(date),deloadWeek:isDeloadWeek(date),
   projection:projection(),
   muscleSetsThisWeek:muscleSets(addDays(date,-dayIdx(date)),date),
   question:pendingQuestion(),
   hipChecks:Array.isArray(db.profile.hipChecks)?db.profile.hipChecks.slice(-8):[],
   isSunday:new Date(date+'T12:00:00').getDay()===0
  };
 }
 const Q_KEY='fitnessOS_coach_question_v1';
 function pendingQuestion(){const q=ls.get(Q_KEY,null);if(!q||!q.text)return null;const p=storedPlan();if(p&&p.answer&&p.answer.askedAt===q.askedAt)return null;return q}
 function openAsk(){
  const q=ls.get(Q_KEY,null),p=storedPlan(),a=p&&p.answer;
  openSheet('Ask your coach','<div class="form-stack">'+(a?'<div class="panel" style="padding:12px"><span class="kicker">You asked</span><p class="note">'+esc(a.question)+'</p><span class="kicker" style="color:var(--accent)">Claude</span><p class="note" style="color:var(--text)">'+esc(a.text)+'</p></div>':'')+
   (pendingQuestion()?'<p class="note">Waiting for an answer to: <b>'+esc(q.text)+'</b>. Claude replies at its next review (tonight).</p>':'')+
   '<div class="field"><label for="askText">Your question</label><textarea id="askText" rows="3" maxlength="400" placeholder="e.g. My left shoulder felt off on the press. Should I swap it tomorrow?"></textarea><small>Answered at the nightly review. For anything urgent or medical, contact your clinician.</small></div><button type="button" class="btn primary" id="askSend">Send to coach</button></div>');
  $('#askSend').onclick=async()=>{const t=$('#askText').value.trim();if(t.length<3){toastSafe('Type a question first.');return}
   ls.set(Q_KEY,{text:t.slice(0,400),askedAt:new Date().toISOString()});
   if(!coachConfigured()){toastSafe('Saved. Connect the daily Claude review in Coach to get an answer.');closeSheet();return}
   try{await uploadSummary(true);toastSafe('Sent. Claude answers at tonight\'s review.')}catch(e){toastSafe('Saved; will send when online.')}
   closeSheet()};
 }
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
 async function coachFetch(path,opts={}){
  const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),15000);
  try{const r=await fetch(coachUrl()+path,{...opts,signal:ctl.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+coachToken(),...(opts.headers||{})}});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('HTTP '+r.status));return j}
  finally{clearTimeout(tm)}
 }
 async function uploadSummary(force){
  if(!coachConfigured()||!navigator.onLine)return {skipped:'offline or not set up'};
  const s=buildSummary();
  if(!s.sufficient&&!s.question&&!force)return {skipped:s.sufficiency.reason};
  const body=JSON.stringify(s),h=hash(body.replace(/"generatedAt":"[^"]*"/,''));
  const meta=ls.get(META_KEY,{});
  if(!force&&meta.lastHash===h)return {skipped:'unchanged'};
  await coachFetch('/coach/summary',{method:'PUT',body});
  ls.set(META_KEY,{...meta,lastHash:h,lastUpload:new Date().toISOString(),lastUploadDate:s.date,lastError:''});
  return {ok:true};
 }
 async function fetchPlan(){
  if(!coachConfigured()||!navigator.onLine)return null;
  const j=await coachFetch('/coach/plan');
  const p=validatePlan(j.plan);
  const meta=ls.get(META_KEY,{});
  if(p){const prev=storedPlan();ls.set(PLAN_KEY,p);ls.set(META_KEY,{...meta,lastPlanFetch:new Date().toISOString(),lastError:''});if(!prev||prev.generatedAt!==p.generatedAt||prev.forDate!==p.forDate)toastSafe('New plan from Claude for '+p.forDate+'.')}
  else ls.set(META_KEY,{...meta,lastPlanFetch:new Date().toISOString()});
  return p;
 }
 let uploadTimer=0;
 function queueCoachUpload(){if(!coachConfigured())return;clearTimeout(uploadTimer);uploadTimer=setTimeout(()=>uploadSummary(false).then(()=>{if(current==='coachhub')renderers.coachhub()}).catch(e=>{ls.set(META_KEY,{...ls.get(META_KEY,{}),lastError:String(e.message||e)})}),4000)}
 async function coachCycle(){
  if(!coachConfigured())return;
  try{await fetchPlan()}catch(e){ls.set(META_KEY,{...ls.get(META_KEY,{}),lastError:String(e.message||e)})}
  try{await uploadSummary(false)}catch(e){ls.set(META_KEY,{...ls.get(META_KEY,{}),lastError:String(e.message||e)})}
  refresh();
 }
 // Today's planned strength session is still "next" until it is logged; after that, the next planned strength day.
 function nextStrengthDate(date){
  if(templates[plannedType(date)]&&!db.workouts.some(w=>w.date===date))return date;
  for(let i=1;i<=7;i++){const ty=plannedType(addDays(date,i));if(templates[ty])return addDays(date,i)}
  return addDays(date,1);
 }
 function toastSafe(m){try{if(typeof toast==='function')toast(m)}catch(e){}}
 renderers.coachhub=function(){
  const p=activePlan(),stale=!p&&storedPlan(),date=T(),suf=sufficiency(date),meta=ls.get(META_KEY,{}),t=targets();
  const nextDate=p?p.forDate:nextStrengthDate(date);
  const type=plannedType(nextDate);
  $('#coachTitle').textContent='Next session';
  $('#coachSub').innerHTML=(p?'<span class="badge claude">Claude</span> ':'<span class="badge">Auto plan</span> ')+esc(new Date(nextDate+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}))+' · '+esc(type);
  const exs=templates[type]?sessionExercises(type).map(e=>({e,r:recommend(e.name,e.reps,type)})):[];
  $('#planHead').innerHTML='<h3>'+esc(type)+'</h3><p class="note" style="font-size:12.5px">'+esc(p&&p.headline?p.headline:(exs.length?'Loads come from your last session and reps in reserve.':'Easy, symptom-free movement. Talk-test pace.'))+'</p>';
  $('#planList').innerHTML=exs.length?exs.map(({e,r})=>'<div class="plan-row"><span class="mini" aria-hidden="true">'+DEMO.svg(e.name,{still:true,size:40})+'</span><span><b>'+esc(e.name)+'</b><small>'+esc(r.note)+'</small></span><span class="load'+(r.load!=null?'':' unset')+'">'+(r.load!=null?fmt(r.load,1)+' lb':'Pick load')+'<small>'+(r.sets||e.sets)+'×'+r.repsLow+'–'+r.repsHigh+'</small></span></div>').join(''):'<div class="plan-row"><span class="mini" aria-hidden="true">'+DEMO.svg('Easy conditioning',{still:true,size:40})+'</span><span><b>Walk or bike 20–25 min</b><small>Keep it conversational; stop if hip symptoms build.</small></span><span class="load">25<small>min</small></span></div>';
  $('#targetsRow').innerHTML='<div><small>Calories</small><b>'+fmt(t.calories)+'</b></div><div><small>Protein</small><b>'+t.protein+' g</b></div><div><small>Steps</small><b>'+fmt(t.steps)+'</b></div><div><small>Sleep</small><b>'+fmt(t.sleepHours,1)+' h</b></div>';
  const sp=storedPlan(),sig=signals();
  const extra=(sp&&sp.answer?'<li><b>Q:</b> '+esc(sp.answer.question)+'<br><b>Claude:</b> '+esc(sp.answer.text)+'</li>':'')+(sp&&sp.weekly?'<li><b>Week:</b> '+esc(sp.weekly.headline)+'</li>':'')+sig.map(x=>'<li>'+esc(x)+'</li>').join('');
  const notes=(p?p.notes.concat(p.flags):[]);
  $('#coachNotes').innerHTML=extra+(notes.length?notes.map(n=>'<li>'+esc(n)+'</li>').join(''):'<li>'+(stale?'Last Claude plan was for '+esc(stale.forDate)+'. The rules engine is in charge until the next review.':'Claude’s notes will appear here after its first review.')+'</li><li>Progress only when every set reaches the top of the range twice with 3+ reps in reserve.</li><li>Use a comfortable range on leg machines. Skip during flares. Breathe through every rep.</li>');
  const ok=coachConfigured();
  const st=ok?(meta.lastError?['warn','Claude review: '+meta.lastError]:[suf.ok?'ok':'','Claude review on · '+(suf.ok?'today is ready':'today: '+suf.reason.toLowerCase())]):['','Claude review off · turn on in ☰ More'];
  $('#coachSub').insertAdjacentHTML('afterend','');
  let cs=$('#coachStatus');if(!cs){cs=document.createElement('p');cs.id='coachStatus';cs.className='coach-status';$('#coachSub').after(cs)}
  cs.innerHTML='<i class="'+st[0]+'"></i>'+esc(st[1]);
 };
 const DEFAULT_WORKER='https://fitness-os-sync.rkaura94.workers.dev';
 function agentPrompt(worker,token){
  return 'You are my strength and nutrition coach for my app Fitness OS. Do this once, then stop.\n\nWORKER = '+worker+'\nTOKEN  = '+token+'\n\n'+
  '1. Run: curl -sS -H "Authorization: Bearer TOKEN" WORKER/coach/agent/summary\n   If it fails, reply "Fitness OS review failed: <error>" and stop. If the host is blocked by network settings, add: "Allow '+worker.replace(/^https?:\/\//,'')+' in Claude Settings → Capabilities."\n\n'+
  '2. Let S = summary, P = S.currentPlan (may be null). Decide the mode:\n   - FULL review if S.sufficient is true, S.date is today or yesterday (America/Toronto), and P?.basedOn is not S.date.\n   - ANSWER-ONLY if FULL does not apply but S.question is not null.\n   - Otherwise stop and reply "No Fitness OS review today: <reason>".\n\n'+
  '3. FULL: review last14Days (7-day average weight vs the prior week, waist, sleep, resting HR, blood pressure, hip score, energy, steps, calories, protein, notes), recentWorkouts (sets, reps, RIR per exercise), hipChecks and S.signals, against S.rulesSuggestion and S.context.\n\n'+
  '4. Hard rules: Use only the current summary templates. Maximum two sets per movement, RIR 3 or more. Respect the leg machine setting and skip legs on a flare. Assisted pull-up loads stay null. No free-weight legs, inversions, flips, jumps or aggressive stretching. Never increase unless all sets hit the top of range at RIR 3+ twice. Hold on amber. Reduce one set on red or deload. Calories 1,800–2,600 and protein 160–200 g unless clearly justified. Set targets.steps to S.stepFloor (my rising weekly step floor) unless there is a clear reason to lower it. If the 7-day BP average is >= 140/90, any reading is >= 180/120, or notes or hipChecks show new or worse hip/back symptoms, chest pain or dizziness: no load increases, and add a flag telling me to contact my clinician. Never give medication advice. Use exercise names exactly as in S.templates.\n\n'+
  '5. Write plan.json:\n   FULL: {"schema":"fitness-os-coach-plan/1","forDate":"<S.rulesSuggestion.forDate or tomorrow>","basedOn":"<S.date>","generatedAt":"<ISO timestamp>","headline":"<max 160 chars>","notes":["<max 4>"],"flags":["<safety only, max 3>"],"targets":{"calories":2300,"protein":180,"steps":8000,"sleepHours":7.5},"nextSession":{"type":"Upper A|Upper B|Upper C|Easy conditioning","note":"<optional>","exercises":[{"name":"...","sets":2,"repsLow":10,"repsHigh":12,"load":40,"rir":3,"cue":"<max 160 chars>"}]}}\n     Use null for load with no history. If S.isSunday is true, also add "weekly":{"weekOf":"<Monday date>","headline":"<this week vs last, max 200 chars>","wins":["<max 3>"],"focus":["<max 3 for next week>"]}.\n   ANSWER-ONLY: copy P exactly (or a minimal valid plan with forDate tomorrow and basedOn S.date if P is null) and only update generatedAt.\n   BOTH: if S.question is not null, add "answer":{"question":"<S.question.text>","askedAt":"<S.question.askedAt>","text":"<direct answer, max 1,000 chars, within the hard rules; say to contact a clinician for anything medical>"}.\n\n'+
  '6. Run: curl -sS -X PUT -H "Authorization: Bearer TOKEN" -H "Content-Type: application/json" --data @plan.json WORKER/coach/agent/plan\n   Confirm the response contains "ok": true.\n\n'+
  '7. Reply with three lines: what changed, why, and what to watch tomorrow (or the answer, in ANSWER-ONLY mode).';
 }
 function openCoachSettings(){
  const meta=ls.get(META_KEY,{}),connected=coachConfigured(),url=ls.str(URL_KEY)||DEFAULT_WORKER;
  openSheet('Claude daily review','<div class="form-stack">'+
   (connected?'<p class="note"><span class="badge claude">Connected</span> Today\'s summary goes to your Worker when the day has enough data. Claude\'s plan appears in Coach and Train.</p>':'<p class="note">Connect once with your <b>cloud sync passphrase</b>. Your Worker creates two private keys: one stays on this device, the other goes into a Claude scheduled task that reviews each logged day and tunes your next session.</p>')+
   '<div class="field"><label for="cWorker">Worker URL</label><input id="cWorker" type="url" inputmode="url" value="'+esc(url)+'"></div>'+
   '<div class="field"><label for="cPass">Cloud sync passphrase</label><input id="cPass" type="password" autocomplete="current-password" placeholder="Used once to pair, never stored"></div>'+
   '<button type="button" class="btn primary" id="cPair">'+(connected?'Reconnect (new keys)':'Connect')+'</button>'+
   '<div id="cPromptWrap" hidden><p class="note"><b>Last step:</b> copy this into a new Claude scheduled task that runs daily at about 9:30 PM. Also allow <b>'+esc(url.replace(/^https?:\/\//,''))+'</b> under Claude Settings → Capabilities. The key is shown only once.</p><textarea id="cPrompt" rows="8" readonly style="font-size:12px"></textarea><button type="button" class="btn secondary" id="cCopy" style="width:100%">Copy Claude task prompt</button></div>'+
   (connected?'<div class="actions"><button type="button" class="btn secondary" id="cSend">Send today now</button><button type="button" class="btn secondary" id="cPull">Get latest plan</button></div>':'')+
   '<p class="note" id="cStatus" role="status">'+(meta.lastUpload?'Last sent '+esc(new Date(meta.lastUpload).toLocaleString()):'')+(meta.lastError?' · Last error: '+esc(meta.lastError):'')+'</p>'+
   '<details class="workflow-details"><summary>What gets sent</summary><div class="details-body"><p class="note">Only on days with a check-in plus a session, 2+ meals or 5,000+ steps: the last 14 days of check-ins (weight, waist, sleep, resting HR, BP, hip score, energy, steps, macros, water, notes), your last 10 workouts with sets, reps and RIR, today\'s meal count, targets and training context. Your Worker keeps only the latest summary, the latest plan and hashed keys.</p><button type="button" class="btn secondary" id="cPreview">Preview today\'s summary</button><pre id="cPre" style="white-space:pre-wrap;font-size:11px;max-height:240px;overflow:auto;background:var(--inset);padding:10px;border-radius:12px;margin-top:10px" hidden></pre></div></details>'+
   (connected?'<button type="button" class="btn danger" id="cOff">Disconnect this device</button>':'')+'</div>');
  const status=m=>{$('#cStatus').textContent=m};
  $('#cPair').onclick=async()=>{
   const u=$('#cWorker').value.trim().replace(/\/+$/,''),pw=$('#cPass').value;
   if(!/^https:\/\/[a-z0-9.-]+$/i.test(u)){status('Enter the https:// Worker URL.');return}
   if(!pw){status('Enter your cloud sync passphrase.');return}
   if(connected&&!confirm('Reconnecting creates new keys. Your existing Claude task will stop working until you paste the new prompt. Continue?'))return;
   status('Connecting…');$('#cPair').disabled=true;
   try{
    const post=async(path,body,tok)=>{const r=await fetch(u+path,{method:'POST',headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify(body||{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('HTTP '+r.status));return j};
    const login=await post('/auth/login',{password:pw});
    const keys=await post('/coach/pair',{},login.token);
    $('#cPass').value='';
    ls.setStr(URL_KEY,u);ls.setStr(TOKEN_KEY,keys.appToken);
    $('#cPrompt').value=agentPrompt(u,keys.agentToken);$('#cPromptWrap').hidden=false;
    status('Connected. Copy the Claude task prompt below.');
    try{await uploadSummary(true)}catch(e){}
    refresh();
   }catch(e){status('Could not connect: '+e.message)}
   finally{$('#cPair').disabled=false}
  };
  $('#cCopy').onclick=async()=>{const t=$('#cPrompt');try{await navigator.clipboard.writeText(t.value);status('Copied. Paste it into a new Claude scheduled task.')}catch(e){t.select();status('Select the text above and copy it.')}};
  if($('#cSend'))$('#cSend').onclick=async()=>{status('Sending…');try{const r=await uploadSummary(true);status(r.ok?'Sent. Claude reviews it on its next run.':'Not sent: '+r.skipped)}catch(e){status('Send failed: '+e.message)}};
  if($('#cPull'))$('#cPull').onclick=async()=>{status('Checking…');try{const p=await fetchPlan();status(p?'Plan for '+p.forDate+' loaded.':'No plan yet.');refresh()}catch(e){status('Failed: '+e.message)}};
  $('#cPreview').onclick=()=>{const pre=$('#cPre');pre.hidden=false;pre.textContent=JSON.stringify(buildSummary(),null,2)};
  if($('#cOff'))$('#cOff').onclick=()=>{ls.setStr(TOKEN_KEY,'');status('Disconnected on this device.');refresh()};
 }

 /* More: health checks, connections and data in one organized place */
 /* Goals & profile; doubles as first-run setup */
 function openProfile(first){
  const p=prof(),num=(id,label,v,step,unit,hint)=>'<div class="field"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="number" inputmode="decimal" step="'+step+'" value="'+(v==null?'':esc(v))+'" placeholder="'+(unit||'')+'">'+(hint?'<small>'+hint+'</small>':'')+'</div>';
  const fm=p.stepMode==='fixed';
  openSheet(first?'Welcome to Fitness OS':'Goals & profile',(first?'<p class="note">Thirty seconds of setup so targets, projections and heart-rate zones fit you. You can change any of this later in ☰ More.</p>':'')+
   '<div class="form-stack" style="margin-top:8px"><div class="field"><label for="pfName">Name</label><input id="pfName" value="'+esc(p.name||'Rachit')+'" autocomplete="given-name"></div>'+
   '<div class="formgrid">'+num('pfStart','Start weight (lb)',p.startWeight,'0.1','lb')+num('pfGoal','Goal weight (lb)',p.target,'0.1','lb')+'</div>'+
   '<div class="formgrid">'+num('pfWaist','Start waist (in)',p.startWaist,'0.1','in')+num('pfBirth','Birth year',p.birthYear||1994,'1','',null)+'</div>'+
   '<div class="formgrid">'+num('pfKcal','Calories / day',p.calories,'10','kcal')+num('pfProtein','Protein / day (g)',p.protein,'5','g')+'</div>'+
   (()=>{const bp=bedPlan(),wm=bp.mode==='wake';return '<div class="field"><label for="pfBedMode">Bedtime</label><select id="pfBedMode"><option value="wake"'+(wm?' selected':'')+'>Work it out from my wake-up time</option><option value="fixed"'+(wm?'':' selected')+'>Fixed bedtime</option></select></div>'+
    '<div class="formgrid"><div class="field" id="pfWakeWrap"'+(wm?'':' hidden')+'><label for="pfWake">Wake-up time</label><input id="pfWake" type="time" value="'+esc(p.wakeTime||'06:30')+'"></div><div class="field" id="pfBedWrap"'+(wm?' hidden':'')+'><label for="pfBed">Bedtime</label><input id="pfBed" type="time" value="'+esc(HHMM.test(p.bedtime||'')?p.bedtime:'23:00')+'"></div>'+num('pfSleep','Sleep target (h)',p.sleepTarget||7.5,'0.25','h')+'</div>'+
    '<p class="note" id="pfBedNote" style="font-size:12px;margin-top:-4px"></p>'})()+
   '<div class="field"><label for="pfStepMode">Daily steps</label><select id="pfStepMode"><option value="auto"'+(fm?'':' selected')+'>Rising floor: last week\'s average + 500 (now '+fmt(stepFloor())+')</option><option value="fixed"'+(fm?' selected':'')+'>Fixed goal</option></select></div>'+
   '<div class="field" id="pfStepWrap"'+(fm?'':' hidden')+'><label for="pfSteps">Fixed step goal</label><input id="pfSteps" type="number" step="500" value="'+esc(p.stepGoal||8000)+'"></div>'+
   '<p class="note" style="font-size:12px">'+(hrZone()?'Easy cardio zone: <b>'+hrZone().lo+'–'+hrZone().hi+' bpm</b> (60–70% of estimated max '+hrZone().max+').':'')+' Your Claude coach can still override targets in its plan.</p>'+
   '<button type="button" class="btn primary" id="pfSave" style="width:100%">'+(first?'Start':'Save')+'</button></div>');
  $('#pfStepMode').onchange=e=>{$('#pfStepWrap').hidden=e.target.value!=='fixed'};
  const bedNote=()=>{const wm=$('#pfBedMode').value==='wake';$('#pfWakeWrap').hidden=!wm;$('#pfBedWrap').hidden=wm;const tg=N($('#pfSleep').value)||7.5;
   if(wm&&HHMM.test($('#pfWake').value)){const b=toHHMM(toMin($('#pfWake').value)-tg*60-15);$('#pfBedNote').textContent='Bed by '+clock(b)+': '+fmt(tg,2)+' h of sleep plus 15 min to fall asleep before '+clock($('#pfWake').value)+'.'}
   else $('#pfBedNote').textContent='Wind-down reminders follow this bedtime.'};
  ['pfBedMode','pfWake','pfSleep'].forEach(id=>$('#'+id).addEventListener('input',bedNote));$('#pfBedMode').onchange=bedNote;bedNote();
  $('#pfSave').onclick=()=>{
   const v=id=>{const x=N($('#'+id).value);return x};
   const d=db.profile;d.name=($('#pfName').value||'').trim().slice(0,30)||'Rachit';
   [['pfStart','startWeight',80,700],['pfGoal','target',80,700],['pfWaist','startWaist',20,80],['pfBirth','birthYear',1920,new Date().getFullYear()-10],['pfKcal','calories',1000,6000],['pfProtein','protein',40,400],['pfSleep','sleepTarget',4,12]].forEach(([id,k,lo,hi])=>{const x=v(id);if(x!==null&&x>=lo&&x<=hi)d[k]=x});
   d.bedMode=$('#pfBedMode').value;if(HHMM.test($('#pfWake').value))d.wakeTime=$('#pfWake').value;if(HHMM.test($('#pfBed').value))d.bedtime=$('#pfBed').value;
   d.stepMode=$('#pfStepMode').value;const sg=v('pfSteps');if(sg&&sg>=2000&&sg<=30000)d.stepGoal=sg;delete d.stepFloor;d.onboarded=true;
   persist();closeSheet();refresh();try{if(window.FitnessOSDevice&&FitnessOSDevice.scheduleReminders)FitnessOSDevice.scheduleReminders()}catch(e){}
   toastSafe(first?'All set. Log your first check-in when you\'re ready.':'Saved.');queueCoachUpload();
  };
 }
 function openMore(){
  const D=window.FitnessOSDevice||{},X=window.FitnessOSExtras||{},meta=ls.get(META_KEY,{});
  const chev='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const row=(id,ico,title,sub)=>'<button type="button" class="more-row" data-more="'+id+'"><span class="ico" aria-hidden="true">'+ico+'</span><span><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span>'+chev+'</button>';
  let bp='';try{const w=db.profile.bpWeek;bp=w&&!w.done?'In progress':'7-day home monitoring + report'}catch(e){}
  let hc='';try{const s=JSON.parse(localStorage.getItem('fos_health_connect_v1')||'{}');hc=s.enabled?'Google Health sync on':'Google Health sync off'}catch(e){}
  let rm='';try{rm=JSON.parse(localStorage.getItem('fos_reminders_v1')||'{}').enabled?'reminders on':'reminders off'}catch(e){}
  openSheet('More','<span class="kicker">Training</span><div class="more-list" style="margin-top:8px">'+
   row('logger',icon('train'),'Detailed workout logger','View or edit all sets')+
   row('coachhub',icon('coach'),'Coach','Recommendations and questions')+
   '</div><span class="kicker">Health checks</span><div class="more-list" style="margin-top:8px">'+
   row('posture',icon('posture'),'Posture & core routines','Guided, with animated demos')+
   row('bp',icon('heart'),'Blood pressure week',bp)+
   row('photos',icon('camera'),'Progress photos','On this device only')+
   '</div><span class="kicker">Connections</span><div class="more-list" style="margin-top:8px">'+
   row('claude',icon('spark'),'Daily Claude review',coachConfigured()?(meta.lastError?'Needs attention':'Connected'):'Off')+
   row('phone',icon('phone'),'Google Health & reminders',(hc||'Android app')+(rm?' · '+rm:''))+
   '</div><span class="kicker">Your data</span><div class="more-list" style="margin-top:8px">'+
   row('profile',icon('target'),'Goals & profile','Goal '+goalWeight()+' lb · '+fmt(targets().calories)+' kcal · bed '+bedtime())+
   row('checkin',icon('edit'),'Full check-in','Waist, hip, BP, notes, macros')+
   row('history',icon('clock'),'History & hunter profile','Past check-ins, sessions, XP')+
   row('backup',icon('cloud'),'Backups & cloud sync','Export, import, encrypted sync')+
   row('classic',icon('train'),'Classic workout logger','Rest timer and full session table')+'</div>');
  $$('[data-more]',$('#sheetBody')).forEach(b=>b.onclick=()=>{const k=b.dataset.more;closeSheet(true);
   if(k==='logger'){
    const s=savedFlow(),w=todayFacts().workout;
    if(s)return openDetailed(s.di);
    if(w&&WEEK_PLAN.includes(w.type))return openDetailed(WEEK_PLAN.indexOf(w.type),w.type);
    train.type=null;return show('train');
   }
   if(k==='coachhub')return show('coachhub');
   if(k==='posture')return openPosture();
   if(k==='bp'&&D.openBpWeek)return D.openBpWeek();
   if(k==='photos'&&X.openPhotos)return X.openPhotos();
   if(k==='claude')return openCoachSettings();
   if(k==='phone'&&D.openDeviceSheet)return D.openDeviceSheet();
   if(k==='checkin')return openLegacy('daily','Full check-in');
   if(k==='history')return openLegacy('progress','History & hunter profile');
   if(k==='backup')return openLegacy('progress','Backups & cloud sync',sec=>{const x=sec.querySelector('#syncPanel')||sec.querySelector('[data-backup]')||[...sec.querySelectorAll('.section-title,summary')].find(e=>/backup|sync/i.test(e.textContent));if(x){const d=x.closest('details');if(d)d.open=true;setTimeout(()=>x.scrollIntoView({block:'start'}),80)}});
   if(k==='profile')return openProfile();
   if(k==='classic')return openLegacy('workout','Classic logger & rest timer');
  });
 }

 /* ------------------------------------------------------------------
    Wiring
    ------------------------------------------------------------------ */
 function refresh(){if(renderers[current])renderers[current]();renderRankChip()}
 // Move Better lives in the existing profile, so backup and private sync carry it.
 const moveNames=['Upper · Press & row','Lower · Leg press','Upper · Pull & reach','Lower · Hamstrings','Light upper body','Easy walk','Weekly review'];
 const moveDays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
 const movePlan=()=>db.profile.moveBetter||{};
 const legMachinesEnabled=()=>movePlan().legs!==false;
 function moveWeek(){
  const start=movePlan().start||T();
  return clamp(1+Math.floor((Date.parse(T())-Date.parse(start))/604800000),1,8);
 }
 function moveTotal(start=addDays(T(),-dayIdx())){
  const days=movePlan().days||{};
  return Array.from({length:7},(_,i)=>days[addDays(start,i)]||{}).reduce((a,b)=>a+(N(b.walk)||0)+(N(b.gym)||0)+(N(b.homeBrisk)||0),0);
 }
 function moveDay(){
  const i=WEEK_PLAN.indexOf(train.type);
  return i<0?dayIdx():i;
 }
 function moveSave(changes,day){
  const m=movePlan(),date=T();
  db.profile.moveBetter={start:date,...m,...changes};
  if(day)db.profile.moveBetter.days={...m.days,[date]:{...m.days?.[date],...day}};
  persist();
 }
 const moveGoals=['55–80','100–120','130–150','150'];
 const moveLevels=[
  'Prepare • 5 ankle rocks and 5 small counter-supported hip hinges. If bending pinches, shift weight side to side only.',
  'High chair • Stand with armrest help and sit slowly. Start at 2 × 4, build to 2 × 6.',
  'Chair touch • Hold a fixed counter. Lower to a stable chair, touch lightly and rise. 2 × 5. Lower the seat gradually.',
  'Supported pause • Hold a fixed rail. Stop with heels planted and take two easy breaths. Stand smoothly. Repeat 3 times.',
  'Light support • At comfortable depth try 3 × 5 seconds with fingertips on the rail. Release only if steady and able to stand. Build toward 10–20 seconds.'
 ];
 const moveSkills=[
 ['Handstand','Wall pushes → incline plank → supported pike → coached exit → wall balance → freestanding hold','Review blood pressure with your clinician before inversions. Start with comfortable wrists and overhead reach.'],
 ['Strict bar muscle-up','Pulldown or assisted pull-up → strict pull-up → high pull and straight-bar dip → coached low-bar transition → full rep','Build stable support above the bar. Keep pulls even and avoid swinging.'],
 ['Dragon flag','Heel slides → dead bugs → bent-knee hollow holds → reverse curls → coached tuck lowers → full flag','Breathe continuously. Review BP before strenuous holds. Never load your neck. Stop if your back arches.'],
 ['Backflip','Ankle control and balance → assessed impact readiness → coached landings and jumps → supervised rotations','No solo flips, home attempts or backyard trampoline practice. Work with a qualified adult gymnastics coach using mats and spotting.']
 ];
 const moveChecks=['High shelf','Jacket','Look behind','Socks','Rise from chair','Pick up a bag','Stairs'];
 const moveTests=['Coins placed','Legible words','Seated toe taps','Support leg'];
 function mobilityBlocks(di){
   const squat=hipFlare()?'Skip squats and any irritating drills.':moveLevels[clamp(Number(movePlan().level)||0,0,4)];
   const blocks=[
    ['6 wall slides • Slide forearms up without arching.','2 × 5 wall pushes • Palms at shoulder height, elbows straight. Push wall away, return slowly.',squat],
    ['1 min • Chin back × 5. Turn head 4 per side. Fold arms and turn ribs 5 per side with hips still.','1 min • Wall slides × 6. Keep ribs down. Use a table slide if shoulders pinch.','1 min • Elbows tucked, rotate forearms outward × 8. Doorway chest stretch 20 sec per side.','1 min • Extend upper back gently over chair × 6. Circle wrists 5 each way.','1 min • 4 heel slides per side. Lie on your back, exhale as one heel slides away, stop before arching. Or alternate opposite arm and leg reaches at a wall.'],
    ['6 heel slides per side • Stay in an easy range.','6 hinges • Hands on counter, hips back slightly, return tall.','15 sec per side • Hold counter and shift weight onto one foot, other toes down.'],
    ['1 min • Rock knee toward wall over toes, heel down × 6 per side. 8 supported heel raises.','1 min • On back, slide heel toward you × 5 per side. Let one bent knee open slightly × 4 per side.','1 min • 6 gentle counter hinges. Slide each leg behind you 5 times without arching.','1 min • '+squat,'1 min • Supported balance 15 sec per side. Stagger feet and lean toward wall, rear heel down 20 sec per side.'],
    ['6 wall slides • Let shoulder blades move freely.','2 × 5 wall pushes • Keep elbows straight, gently push wall away.','4 heel slides per side • Lie on back, exhale as heel slides away. Stop before low back arches.'],
    ['Easy walk or rest. Keep it comfortable.'],
    ['Rest or easy walk. Review your week and weight trend. Compare everyday tasks every two weeks.']
   ];
   return blocks[di];
 }
 // Reading the same targets as the logger keeps reduced set counts and exercise
 // substitutions in sync. Browsing the week never saves a draft or starts a timer.
 function liftingPreview(type,date,minutes){
  const exercises=sessionExercises(type),draft=loadDraft(type,date,exercises);
  const rows=exercises.map((e,i)=>'<div><dt>'+esc(e.name)+'</dt><dd>'+draft.ex[i].length+' × '+esc(e.reps)+'</dd></div>').join('');
  return '<section class="mbLifts" aria-label="Planned lifts"><div><h4>'+icon('train')+' Lifting · '+minutes+' min</h4><span>Sets × reps</span></div><dl>'+rows+'</dl></section>';
 }
 function openMove(di,tab=0,week=0){
  let timer;
  const date=T(),root=document.createElement('div');
  root.className='mb';
  const stop=()=>clearInterval(timer);
  openSheet(['Week plan','Skills','Both sides','Mobility & coordination'][tab],root,stop);
  function draw(){
   stop();
   const m=movePlan(),d=m.days?.[date]||{},w=moveWeek(),phase=Math.floor((w-1)/2);
   const level=clamp(Number(m.level)||0,0,4);
   const type=WEEK_PLAN[di],lift=!!templates[type];
   const btn=(action,label,on=false)=>'<button type="button" class="chip" data-mb="'+action+'" aria-pressed="'+on+'">'+label+'</button>';
   const field=(k,label,v,max=240)=>'<label>'+label+'<input aria-label="'+label+'" data-value="'+k+'" type="number" inputmode="numeric" min="0" max="'+max+'" value="'+esc(v??'')+'"></label>';
   const tick=(k,label)=>'<label class="mbTick"><input type="checkbox" data-tick="'+k+'" '+(d[k]?'checked':'')+'>'+esc(label)+'</label>';
   let html='<div class="mbNav">'+['Plan','Skills','Both sides','Checks'].map((v,i)=>btn('tab'+i,v,i===tab)).join('')+'</div>';
   if(tab===0){

    html+='<div class="mbDays">'+moveDays.map((v,i)=>btn('day'+i,v+'<small>'+(i===4?'Light':i<5?/^Lower/.test(WEEK_PLAN[i])?'Lower':'Upper':'Rest')+'</small>',i===di)).join('')+'</div>';
    const noLifts=lift&&!sessionExercises(type).length;
    html+='<h3 class="mbDayTitle">'+moveNames[di]+'</h3>';
    if(lift){
     const logged=db.workouts.some(w=>w.date===date&&w.type===type),s=savedFlow();
     if(noLifts)html+='<p class="mbPaused">Leg machines are paused. Keep mobility comfortable and skip any painful movements.'+(legMachinesEnabled()?'':' You can turn leg machines back on in Skills.')+'</p>';
     else html+=liftingPreview(type,date,LIFT_MIN);
     if(!noLifts){
      html+=homeSchedule();
      const action=logged?'Review today’s log':(s?.di===di?'Resume ':'Start ')+moveDays[di]+' workout'+(dayIdx()===di?'':' · log today');
      html+='<button type="button" class="btn primary" data-mb="train">'+action+'</button>';
     }
     html+='<h3>Before leaving · 10 min</h3><p>Walk or march gently for 5 minutes. Spend 5 minutes on these drills.</p>';
    }
    html+=mobilityBlocks(di).map((s,i)=>tick('d'+di+'x'+i,s)).join('');
    if(lift&&!noLifts)html+='<details><summary>How to use the 45 minutes</summary><p>Start with easy practice sets after the trip. Allow about '+(di<3&&di!==1?'7':'9')+' minutes per exercise for setup, practice, working sets and rest. Don’t rush or add sets just to fill time.</p><p>For the first two reps, notice where you feel the effort. Lower over two seconds and match both sides. Breathe steadily. Leave '+(di===4?'four':'three')+' good reps. Rest 90 seconds or longer as needed.</p></details>';
    if(lift)html+='<details><summary>Back home · 20 min</summary><p>Walk or ride for 5 minutes at an easy pace, 10 minutes briskly and 5 minutes slowly. Start the separate timer in Today after saving your lifts.</p></details>';
    html+='<div class="mbHero"><small>WEEK '+w+' / 8 · MODERATE CARDIO</small><h3 id="mbTotal">'+moveTotal()+' min this week</h3>Goal '+moveGoals[phase]+' min · Mon–Sun</div>';
    html+='<h3>Today’s minutes</h3><p>Count only moderate minutes. You can talk but singing is hard. '+['Add 1–3 brisk 10-minute walks this week if comfortable.','Add a brisk 10-minute walk on five weekdays.','Build toward 8–10 extra 10-minute walks over the week.','Aim for another 100 moderate minutes across the week if comfortable.'][phase]+'</p><div class="mbGrid">'+field('gym','Gym cardio',d.gym,45)+field('walk','Other walks',d.walk)+'</div><p>After-gym cardio is counted separately'+(N(d.homeBrisk)!=null?' · '+d.homeBrisk+' min saved':'')+'. Edits save to today.</p>';

    html+='<details><summary>Eight-week progression</summary>'+moveGoals.map((g,i)=>'<p>Weeks '+(2*i+1)+'–'+(2*i+2)+' · '+g+' moderate minutes</p>').join('')+'<p>Start with half the mobility reps and one working set if returning from illness. Progress only if symptoms settle by next morning. After week 8, hold and review.</p></details>';
   }else if(tab===1){
    html+='<h3>Heels-down squat</h3><p>Choose a comfortable starting level. After two comfortable sessions with no next-day worsening, change only depth, support or duration. Stop for pinching or catching.</p>'+moveLevels.map((s,i)=>'<label class="mbTick"><input type="radio" name="mbLevel" value="'+i+'" '+(i===level?'checked':'')+'>'+i+' · '+s+'</label>').join('');
    html+='<h3>Strength options</h3>'+['Include leg machines on strength days','Wednesday assisted pull-ups instead of pulldowns'].map((s,i)=>'<label class="mbTick"><input type="checkbox" data-option="'+['legs','pull'][i]+'" '+((i?m.pull:legMachinesEnabled())?'checked':'')+'>'+s+'</label>').join('')+'<p>Leg machines pause automatically during a hip flare. Changes apply when the logger reopens. Finish any active sets first.</p>';
    html+='<h3>Long-term skills</h3><p>Choose the step you are practising. No automatic advancement.</p>'+moveSkills.map(([s,steps,cue],i)=>'<details><summary>'+s+' · '+esc(steps.split(' → ')[m['skill'+i]||0])+'</summary><p>'+cue+'</p>'+steps.split(' → ').map((x,j)=>'<label class="mbTick"><input type="radio" name="skill'+i+'" value="'+j+'" '+(j===(m['skill'+i]||0)?'checked':'')+'>'+x+'</label>').join('')+'</details>').join('');
   }else if(tab===2){
    html+='<h3>Weekday lunch · 5 min</h3><p>Use a stable chair and fixed counter. Accuracy first. Stop if painful. For one-minute drills go left, right, left for 20 seconds each.</p>';
    html+=sideDrills.map((s,i)=>tick('side'+i,'1 min • '+s)).join('');
    html+=btn('timer','Start 20 s timer')+'<p>Weeks 1–2 · Slow and precise. Weeks 3–4 · Add speed or shrink targets. Weeks 5–8 · Try a new pattern or shopping list. Keep test conditions fixed.</p><h3>In the gym</h3><p>On one independent machine, practise 6–8 light reps per side instead of the first set, left first. Match clean range and reps. Use both sides on the leg press. Log only comparable bilateral loads, put single-side details in notes.</p>';
   }else{
    const times=[0,2,4,6,8],r=m.reviews?.[week]||{},prev=m.reviews?.[week-2]||{};
    html+='<h3>Compare every two weeks</h3><div class="mbNav">'+times.map(i=>btn('week'+i,i?'W'+i:'Start',i===week)).join('')+'</div><p>Difficulty 0 easy to 10 unable. Skip painful tests. Previous scores in parentheses.</p><div class="mbGrid">';
    moveChecks.forEach((s,i)=>{html+=field('task'+i,s+' ('+(N(prev['task'+i])??'–')+')',r['task'+i],10)});
    html+=field('squat','Squat level',r.squat,4)+'</div><h3>Left and right</h3><p>Clean attempts in 20 seconds per side. For writing count legible words out of five. Score the standing leg for support.</p>';
    moveTests.forEach((s,i)=>{html+='<b>'+s+' ('+(N(prev['L'+i])??'–')+' / '+(N(prev['R'+i])??'–')+')</b><div class="mbGrid">'+['L','R'].map(k=>field(k+i,k==='L'?'Left':'Right',r[k+i],i===1?5:100)).join('')+'</div>'});
    html+='<h3>Skill notes</h3>'+['Wall push control','Pull assistance','Heel slide reps','Hip comfort'].map((s,i)=>'<label>'+s+'<input maxlength="64" data-value="note'+i+'" value="'+esc(r['note'+i]||'')+'"></label>').join('');
   }
   root.innerHTML=html+'<p id="mbStatus" role="status">Changes save to your Fitness OS profile.</p>';
   root.parentElement.scrollTop=0;
  }
  root.onclick=e=>{
   const a=e.target.closest('[data-mb]')?.dataset.mb;if(!a)return;
   if(a==='timer'){
    stop();const b=e.target,end=Date.now()+20000;b.textContent='20 s';
    timer=setInterval(()=>{const n=Math.ceil((end-Date.now())/1000);b.textContent=n>0?n+' s':'Done · restart';if(n<=0)stop()},200);return;
   }
   if(a==='train'){closeSheet(true);startGuided(di);return}
   if(a.startsWith('tab')){tab=+a.slice(3);$('#sheetTitle').textContent=['Week plan','Skills','Both sides','Mobility & coordination'][tab]}
   if(a.startsWith('day'))di=+a.slice(3);
   if(a.startsWith('week'))week=+a.slice(4);
   draw();
  };
  root.onchange=({target:t})=>{
   const {tick,option,value:k}=t.dataset;
   if(!t.checkValidity()){t.reportValidity();$('#mbStatus').textContent='Outside range · not saved';return}
   if(tick)moveSave({},{[tick]:t.checked});
   else if(option)moveSave({[option]:t.checked});
   else if(t.name)moveSave({[t.name==='mbLevel'?'level':t.name]:+t.value});
   else if(k==='gym'||k==='walk'){moveSave({},{[k]:N(t.value)});$('#mbTotal').textContent=moveTotal()+' min this week'}
   else if(k){const reviews=movePlan().reviews||{};moveSave({reviews:{...reviews,[week]:{...reviews[week],[k]:t.type==='number'?N(t.value):t.value}}})}
   $('#mbStatus').textContent='Saved for '+date;
  };
  draw();
 }


 /* Guided session. Only a confirmed finish creates a workout. The detailed
    logger owns the same set draft. Timers use deadlines across backgrounding. */
 const clockText=seconds=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');

 function homeSchedule(){
  return '<div class="mbSplit"><span><small>Before leaving</small><b>10 min prep</b></span><span><small>At the gym</small><b>45 min lifting</b></span><span><small>Back home</small><b>20 min walk</b></span></div>';
 }
 function sessionPlan(di){
  return [
   {id:'warm',name:'Home warm-up',short:'Home · 5 min',min:PREP_MIN/2},
   {id:'move',name:'Mobility',short:'Mobility · 5 min',min:PREP_MIN/2},
   {id:'sets',name:'Lifting',short:'Gym · 45 min',min:LIFT_MIN}
  ];
 }
 function gymReady(d){
  return `<span class="kicker">At the gym · Timer paused</span><h2>Ready to lift?</h2>
   <p>Start when you arrive. Warm up again with easy practice sets, breathe steadily and build up to your working weight. The 45 minutes includes rests and equipment setup.</p>
   ${liftingPreview(d.type,d.date,LIFT_MIN)}
   ${primaryFlow('lift','Start 45 min of lifting')}`;
 }
 function liftRemaining(){
  return Math.max(0,Math.ceil((flow.liftPaused??(flow.liftEnd-Date.now()))/1000));
 }
 function liftButton(){
  return `<button type="button" id="liftClock" class="flow-link" data-flow="liftPause" aria-label="Pause lifting timer"></button>`;
 }
 function updateLiftClock(){
  const button=$('#liftClock');
  if(!button||!flow.liftEnd)return;
  const left=liftRemaining(),paused=flow.liftPaused!=null;
  const text=left?(paused?'Resume ':'Lift · ')+clockText(left)+(paused?'':'  Ⅱ'):'45 min reached';
  if(button.textContent===text)return;
  if(!left&&button.textContent)buzz([60,60,60]);
  button.textContent=text;
  button.disabled=!left;
  button.setAttribute('aria-label',left?(paused?'Resume':'Pause')+' lifting timer, '+clockText(left)+' left':'45 minutes reached. Finish at your own pace.');
 }
 function beginLifting(){
  flow.liftEnd=Date.now()+LIFT_MIN*60000;
  flow.liftPaused=null;
 }

 let flowTick=null,flow=null,lockUntil=0;
 function saveFlow(){
  const s=flow;
  if(!ls.set(FLOW_KEY,s))toastSafe('Device storage is full. Keep this workout open.');
 }
 function writeSets(d){
  if(!ls.set(DRAFT_KEY+d.type,d))toastSafe('Could not save the set on this device.');
 }
 function startGuided(di){
  const s=savedFlow(),type=WEEK_PLAN[di];
  if(di>=5)return openPosture();
  if(db.workouts.some(w=>w.date===T()&&w.type===type))return openDetailed(di,type);
  if(!s&&!sessionExercises(type).length)return openMove(di);
  if(s&&s.di!==di){
   openSheet('Workout in progress',`<p>Your ${moveDays[s.di]} session is open. Resume it or use End early to review what you’ve logged.</p><div class="actions"><button type="button" class="btn primary" id="resumeFlow">Resume workout</button><button type="button" class="btn secondary" id="stopFlow">End early</button></div>`);
   $('#resumeFlow').onclick=()=>{closeSheet(true);startGuided(s.di)};
   $('#stopFlow').onclick=()=>{closeSheet(true);startGuided(s.di);flowAction('end')};
   return;
  }
  stopRestPill();
  flow=s||{date:T(),di,step:0,skipped:[],held:{},changes:{},liftEnd:null,liftPaused:null};
  if(!s){lockUntil=0;setPhase(0);saveFlow()}
  show('session');
 }
 function setPhase(step){
  flow.step=step;
  const p=sessionPlan(flow.di)[step];
  flow.end=p&&p.id!=='sets'?Date.now()+p.min*60000:null;
  flow.paused=null;flow.rest=null;flow.edit=false;
  if(p?.id==='sets'){flow.liftEnd=null;flow.liftPaused=null}
 }
 function currentDraft(){
  const type=WEEK_PLAN[flow.di],prev=ls.get(DRAFT_KEY+type,null);
  const d=loadDraft(type,flow.date);
  // A flare, a changed machine preference or a synced profile can change the roster.
  if(prev?.date===flow.date&&JSON.stringify(prev.names)!==JSON.stringify(d.names)){
   prev.names?.forEach((n,i)=>{if(!d.names.includes(n))flow.held[n]=prev.ex[i]});
   d.names.forEach((n,i)=>{if(flow.held[n]){d.ex[i]=flow.held[n];delete flow.held[n]}});
   writeSets(d);saveFlow();
  }
  return d;
 }
 function nextSet(d){
  for(const [i,name] of d.names.entries()){
   const j=d.ex[i].findIndex(s=>!s.done);
   if(j>=0&&!flow.skipped.includes(name))return {i,j,name,sets:d.ex[i],set:d.ex[i][j]};
  }
 }
 function completedExercises(d){
  return Object.entries({...flow.held,...Object.fromEntries(d.names.map((n,i)=>[n,d.ex[i]]))})
   .map(([name,sets])=>({name,sets:sets.filter(x=>x.done&&(x.reps!=null||x.weight!=null)).map(x=>({
    weight:String(x.weight??''),reps:String(x.reps??''),rir:String(x.rir??'')
   }))})).filter(e=>e.sets.length);
 }
 function finishGuided(d){
  const s=flow,date=s.date,exercises=completedExercises(d),minutes=s.minutes||0;
  const type=exercises.length?d.type:'Easy conditioning';
  const day={...s.changes};
  if(s.minutes!=null)day.gym=s.moderate;
  if((exercises.length||minutes)&&db.workouts.some(w=>w.date===date&&w.type===type)){
   toastSafe('Already logged today. Review your saved session to edit it.');return show('home');
  }
  if(exercises.some(e=>e.sets.some(x=>x.reps!==''&&(!Number.isInteger(+x.reps)||+x.reps<1||+x.reps>100)||x.weight!==''&&(+x.weight<0||+x.weight>2000)))){
   toastSafe('Check your earlier entries in the detailed logger.');return openDetailed(s.di);
  }
  const note=String(d.notes||'').trim(),cardio=minutes?`${minutes} min cardio · ${s.moderate} min moderate`:'';
  const record={date,type,exercises,notes:[cardio,note].filter(Boolean).join('. ')};
  if(!exercises.length&&minutes)Object.assign(record,{minutes,effort:s.moderate?'Moderate':'Easy'});
  ls.setStr(FLOW_KEY,'');flow=null;train.type=null;
  if(!exercises.length&&!minutes){
   if(Object.keys(day).length)moveSave({},day);
   show('home');toastSafe(Object.keys(day).length?'Mobility saved. No workout added.':'No workout added.');return;
  }
  commitWorkout(record,day);
  show('home');
 }
 const flowButton=(id,label,kind='flow-link')=>`<button type="button" data-flow="${id}" class="${kind}">${label}</button>`;
 const primaryFlow=(id,label)=>flowButton(id,label,'btn primary flow-main');
 function fieldsForSet(x,assisted){
  const input=(k,label,max,min=0)=>`<label>${label}<input type="number" inputmode="${k==='weight'?'decimal':'numeric'}" id="flow-${k}" min="${min}" max="${max}" step="${k==='weight'?'any':1}" value="${esc(x[k]??'')}" placeholder="—" ${k==='reps'?'required':''}></label>`;
  return `<div class="flow-fields">${assisted?'':input('weight','Weight · lb',2000)}${input('reps','Reps',100,1)}${input('rir','Reps left',10)}</div>`;
 }
 function flowCue(n){
  if(/lateral raise/i.test(n))return 'Lift your elbows out gently. Keep your shoulders away from your ears.';
  if(/triceps/i.test(n))return 'Keep both elbows still. Feel the backs of your arms straighten the cable.';
  if(/biceps/i.test(n))return 'Curl slowly with your elbows still. Let both hands travel the same distance.';
  if(/reverse pec/i.test(n))return 'Keep your chest on the pad. Open both arms evenly without shrugging.';
  if(/calf/i.test(n))return 'Press through both forefeet and lower your heels slowly without bouncing.';
  if(/abduction/i.test(n))return 'Use a small, comfortable range. Keep your pelvis still. Skip if it pinches.';
  if(/leg press/i.test(n))return 'Press evenly through both feet. Stay shallow and stop if it pinches.';
  if(/leg curl/i.test(n))return 'Feel the backs of your thighs work. Keep your hips still.';
  if(/extension/i.test(n))return 'Tighten the front of each thigh and straighten both knees smoothly.';
  if(/row/i.test(n))return 'Feel your upper back work. Draw both handles toward your ribs evenly.';
  if(/pull/i.test(n))return 'Bring both elbows toward your sides. Avoid swinging or shrugging.';
  return 'Feel your chest work on the first two reps. Press both handles evenly.';
 }
 function strengthView(d,x){
  const {i,j,name,sets,set}=x,edit=flow.edit||set.weight==null&&name!=='Assisted pull-up';
  const e=sessionExercises(d.type)[i],rec=recommend(name,e.reps,d.type);
  const rest=flow.rest>Date.now(),prev=lastSetsFor(name)?.sets?.[j],assisted=name==='Assisted pull-up';
  const media=assisted?'':`<div class="ex-stage">${DEMO.svg(name,{tempo:true})}</div>`;
  const last=prev&&N(prev.weight)!=null?`Last time ${esc(prev.weight)} lb × ${esc(prev.reps)} · `:'';
  const target=`${set.weight==null?'':esc(set.weight)+' lb × '}${esc(set.reps)} reps`;
  return `<div class="flow-ex">${media}<div><span class="kicker">Machine ${i+1}/${d.names.length} · Set ${j+1}/${sets.length}</span>
   <h2>${esc(name)}</h2><p>${flowCue(name)}</p><small>${last}${esc(e.reps)} reps · Leave ${rec.rir||3} in reserve</small>
   ${edit?fieldsForSet(set,assisted):`<div class="flow-target"><b>${target}</b>${flowButton('edit','Adjust')}</div>`}
   ${assisted?'<p>Log reps only. Put assistance in your notes.</p>':''}
   ${edit&&!assisted&&set.weight==null?'<small>Choose a comfortable weight or log reps only.</small>':''}
   <details><summary>Form & load tips</summary><p>Take two seconds to lower. Breathe through each rep. Rest longer if needed.</p><p>${esc(rec.note)}</p></details>
   </div></div>
   ${rest?`<div class="flow-rest"><b>Rest <span id="flowClock" role="timer"></span></b>${flowButton('moreRest','+30 s')}${flowButton('skipRest','Skip rest')}</div>`:primaryFlow('log','Log set '+(j+1)+' of '+sets.length)}`;
 }
 function timedView(p){
  const di=flow.di;
  const titles={warm:'Walk or march at home',move:moveNames[di]};
  const cue={warm:'Before leaving, start gently and keep breathing comfortably. The gym clock starts separately.',move:'Before leaving, move within a comfortable range. Skip anything painful.'};
  const drills=p.id==='move'?`<ol class="flow-drills">${mobilityBlocks(di).map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:'';
  return `<span class="kicker">${esc(p.name)} · ${p.min} min</span><h2>${esc(titles[p.id])}</h2><p>${cue[p.id]}</p>
   <div class="flow-time ${drills?'compact':''}"><b id="flowClock" role="timer"></b>${flowButton('pause',s.paused==null?'Pause':'Resume','btn secondary')}</div>
   ${drills}${primaryFlow('next',p.name+' done')}`;
 }
 function wrapView(d){
  const s=flow,ex=completedExercises(d),sets=ex.reduce((n,e)=>n+e.sets.length,0);
  const summary=[sets?sets+' sets':'',s.minutes?s.minutes+' min cardio · '+s.moderate+' moderate':'',Object.keys(s.changes).length?'Mobility complete':''].filter(Boolean);
  return `<span class="kicker">Wrap up</span><h2>${sets||s.minutes?'Ready to save?':'End session?'}</h2><p>${summary.join(' · ')||'No sets, mobility or cardio to save.'}</p>
   ${ex.map(e=>`<div class="flow-summary"><b>${esc(e.name)}</b><span>${e.sets.map(x=>(x.weight!==''?esc(x.weight)+' × ':'')+esc(x.reps)).join(' · ')}</span></div>`).join('')}
   <label class="flow-notes">Notes · Optional<input type="text" id="flowNotes" value="${esc(d.notes)}" placeholder="Assistance, left/right or other details"></label>
   ${primaryFlow('finish',sets||s.minutes?'Save workout':summary.length?'Save mobility only':'End without logging')}`;
 }
 function tickSession(){
  if(current!=='session'||!flow)return;
  if(flow.date!==T())return show('home');
  updateLiftClock();
  const out=$('#flowClock');if(!out)return;
  const rest=flow.rest!=null,ms=rest?flow.rest-Date.now():flow.paused??(flow.end-Date.now());
  if(ms<=0&&rest){flow.rest=null;saveFlow();buzz([60,50,60]);renderers.session();return}
  const label=clockText(Math.max(0,Math.ceil(ms/1000)));
  if(out.textContent===label)return;
  if(label==='0:00'){if(out.textContent)buzz(60);const b=$('[data-flow="pause"]');if(b)b.hidden=true}
  out.textContent=label;
 }
 renderers.session=function(){
  clearInterval(flowTick);
  flow=savedFlow();
  if(!flow)return show('home');
  const s=flow,plan=sessionPlan(s.di),d=currentDraft(),x=nextSet(d);
  if(plan[s.step]?.id==='sets'&&!x){setPhase(s.step+1);saveFlow()}
  const p=plan[s.step],sets=p?.id==='sets',waiting=sets&&!s.liftEnd;
  const panel=$('#session');
  const undo=s.undo?flowButton('undo','Undo '+s.undo.label):'';
  const skip=p&&!waiting?flowButton('skip',sets?'Skip exercise':'Skip step'):'';
  panel.innerHTML=`<div class="flow-page">
   <div class="flow-top">${flowButton('home','‹ Today')}${sets&&!waiting?liftButton():'<b>'+esc(moveNames[s.di])+'</b>'}<span>${p?s.step+1+'/'+plan.length:'Review'}</span></div>
   <div class="flow-track" aria-hidden="true">${plan.map((q,i)=>`<i class="${i<s.step?'past':i===s.step?'now':''}"></i>`).join('')}</div>
   <div class="panel flow-card">${!p?wrapView(d):waiting?gymReady(d):sets?strengthView(d,x):timedView(p)}</div>
   <div class="flow-links">${undo}${skip}${p&&!sets?flowButton('lift','Already at gym'):''}${sets?flowButton('end','End early'):''}</div></div>`;
  panel.scrollTop=0;
  tickSession();flowTick=setInterval(tickSession,500);
 };
 function flowInput(el){
  if(!flow)return;
  const d=currentDraft(),x=nextSet(d);
  if(el.id==='flowNotes'){d.notes=el.value;writeSets(d);return}
  const k=el.id.slice(5);
  if(x&&['weight','reps','rir'].includes(k)){x.set[k]=N(el.value);writeSets(d)}
 }
 function flowAction(a){
  if(a==='home')return show('home');
  const s=flow;
  if(!s||s.date!==T()||!savedFlow())return show('home');
  const d=currentDraft(),plan=sessionPlan(s.di),p=plan[s.step],x=nextSet(d);
  if(a==='lift'){
   if(s.liftEnd||!p||!x)return;
   if(p.id!=='sets'){setPhase(plan.findIndex(q=>q.id==='sets'));s.undo=null}
   beginLifting();lockUntil=Date.now()+320;
  }else if(a==='liftPause'){
   if(!s.liftEnd)return;
   if(s.liftPaused==null)s.liftPaused=Math.max(0,s.liftEnd-Date.now());
   else{s.liftEnd=Date.now()+s.liftPaused;s.liftPaused=null}
   saveFlow();updateLiftClock();return;
  }else if(a==='edit')s.edit=true;
  else if(a==='pause'){
   if(s.paused==null)s.paused=Math.max(0,s.end-Date.now());
   else{s.end=Date.now()+s.paused;s.paused=null}
  }else if(a==='skipRest')s.rest=null;
  else if(a==='moreRest')s.rest+=30000;
  else if(a==='undo'&&s.undo){
   const u=s.undo;
   if(u.set){
    const i=d.names.indexOf(u.set.name),slot=d.ex[i]?.[u.set.j];
    if(slot){slot.done=false;writeSets(d)}
    else if(s.held[u.set.name]?.[u.set.j])s.held[u.set.name][u.set.j].done=false;
   }
   delete s.minutes;delete s.moderate;Object.assign(s,u.state);s.undo=null;
  }else{
   if(a!=='end'&&Date.now()<lockUntil)return;
   if(a==='finish')return finishGuided(d);
   if(a==='log'||a==='next')for(const el of $$('#session input'))if(!el.reportValidity())return;
   // One undo snapshot, without nesting past snapshots.
   const {undo,held,...state}=s;
   s.undo={label:a==='log'?'set':a==='skip'?'skip':a==='end'?'end':'step',state:{...state,rest:null}};
   if(a==='end')setPhase(plan.length);
   else if(p.id==='sets'){
    if(!x||s.rest&&a==='log')return;
    if(a==='skip')s.skipped=[...s.skipped,x.name];
    else{
     const {set,sets,j,name}=x;
     if(set.reps==null||set.reps<1||set.reps>100)return;
     if(name==='Assisted pull-up')set.weight=null;
     set.done=true;s.undo.set={name,j};
     if(sets[j+1]&&!sets[j+1].done)Object.assign(sets[j+1],{weight:set.weight,reps:set.reps});
     writeSets(d);buzz(25);
    }
    s.edit=false;
    if(!nextSet(d))setPhase(s.step+1);
    else if(a==='log')s.rest=Date.now()+(N(ls.str('fos_rest_sec'))||90)*1000;
   }else{
    if(a==='next'&&p.id==='move')s.changes=Object.fromEntries(mobilityBlocks(s.di).map((_,i)=>['d'+s.di+'x'+i,true]));
    setPhase(s.step+1);
   }
   lockUntil=Date.now()+320;
  }
  saveFlow();renderers.session();
 }


 function wire(){
  $('#session').addEventListener('input',e=>flowInput(e.target));
  document.addEventListener('click',e=>{
   const t=e.target.closest('button,[data-close-sheet]');if(!t)return;
   if(t.matches('[data-close-sheet],#sheetClose'))return closeSheet();
   if(t.dataset.flow&&current==='session')return flowAction(t.dataset.flow);
   if(t.id==='progressPlan')return openMove(dayIdx());
   if(t.id==='progressSkills')return openMove(dayIdx(),1);
   if(t.id==='progressChecks'||t.id==='todayChecks')return openMove(dayIdx(),3,checkWeek());
   if(t.id==='todayRecap')return openRecap(0);
   if(t.id==='leftPractice')return openPractice();
   if(t.id==='afterGym')return openHomeWalk();
   if(t.id==='dayFood'){foodDay=dayIdx();return show('food')}
   if(t.id==='daySteps')return openQuickLog(true);
   if(t.dataset.metric){chartState.metric=t.dataset.metric;chartState.first=true;return show('trends')}
   if(t.id==='mbHome')return openMove(savedFlow()?.di??dayIdx());
   if(t.id==='mbTrain'||t.id==='mbWrap')return openMove(moveDay());
   if(t.id==='nextBtn')return nextAction();
   if(t.id==='quickAdd')return openQuickLog();
   if(t.id==='moreBtn')return openMore();
   if(t.id==='rankChip')return openLegacy('progress','Hunter profile',sec=>{const b=$('#ariseProgressPanel',sec);if(b)setTimeout(()=>b.scrollIntoView({block:'start'}),60)});
   if(t.dataset.restDay)return openPosture();
   if(t.dataset.type){train.viewDay=t.dataset.viewDay!=null?Number(t.dataset.viewDay):null;train.type=t.dataset.type;train.page=0;stopRestPill();return renderers.train()}
   if(t.dataset.effort){train.draft.effort=t.dataset.effort;saveDraft();$$('[data-effort]').forEach(b=>b.setAttribute('aria-pressed',String(b===t)));return}
   if(t.dataset.go!=null){const p=$('#pager');p.scrollTo({left:Number(t.dataset.go)*p.clientWidth,behavior:calm()?'auto':'smooth'});return}
   const st=t.closest('.stepper');
   if(st&&t.dataset.d){const inp=$('input',st),step=Number(st.dataset.step),v=N(inp.value)||0;inp.value=Math.max(0,+(v+Number(t.dataset.d)*step).toFixed(2));inp.dispatchEvent(new Event('change',{bubbles:true}));return}
   if(t.classList.contains('set-done')){const line=t.closest('.set-line'),card=t.closest('.ex-card'),i=Number(card.dataset.ex),j=Number(line.dataset.set),s=train.draft.ex[i][j];s.done=!s.done;saveDraft();line.classList.toggle('done',s.done);t.setAttribute('aria-pressed',String(s.done));updateDots();
    if(s.done){buzz(20);startRestPill(N(ls.str('fos_rest_sec'))||90);const sets=train.draft.ex[i];if(sets.every(x=>x.done)){setTimeout(()=>{const p=$('#pager');p.scrollTo({left:(i+1)*p.clientWidth,behavior:calm()?'auto':'smooth'})},calm()?0:500)}}return}
   if(t.dataset.rir!=null&&t.closest('.ex-card')){const card=t.closest('.ex-card'),wrap=t.closest('.rir'),line=wrap.previousElementSibling,i=Number(card.dataset.ex),j=Number(line.dataset.set),r=Number(t.dataset.rir);const s=train.draft.ex[i][j];s.rir=s.rir===r?null:r;saveDraft();$$('button',wrap).forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.rir)===s.rir)));return}
   if(t.dataset.rest){if(t.dataset.rest==='stop')return stopRestPill();rest.end+=30000;rest.total+=30;return}
   if(t.id==='finishBtn')return finishSession();
   if(t.dataset.routine){openPosture(t.dataset.routine);return}
   if(t.dataset.guideGo!=null){guide.i=Number(t.dataset.guideGo);return renderGuide()}
   if(t.id==='guideNext')return guideNext();
   if(t.id==='guidePrev'){if(guide.i>0){guide.i--;renderGuide()}return}
   if(t.id==='guideTimer')return guideTimer();
   if(t.id==='classicLogger')return openLegacy('workout','Classic logger & rest timer');
   if(t.dataset.day!=null){foodDay=Number(t.dataset.day);return renderers.food()}
   if(t.dataset.eat!=null)return toggleEat(Number(t.dataset.eat));
   if(t.dataset.eatSheet!=null){toggleEat(Number(t.dataset.eatSheet));return closeSheet()}
   if(t.dataset.recipe!=null)return openRecipe(Number(t.dataset.recipe));
   if(t.id==='groceryBtn')return openLegacy('nutrition','Groceries & full week',sec=>{const g=$('#groceryList',sec);if(g){const d=g.closest('details');if(d)d.open=true;setTimeout(()=>g.scrollIntoView({block:'start'}),80)}});
   if(t.id==='weekBtn')return openLegacy('nutrition','Full week menu');
   if(t.dataset.metricChip){chartState.metric=t.dataset.metricChip;chartState.first=true;return renderers.trends()}
   if(t.dataset.range){chartState.range=Number(t.dataset.range);chartState.first=true;return renderers.trends()}
   if(t.id==='historyBtn')return openLegacy('progress','History & data');
   if(t.id==='recapBtn')return openRecap(0);
   if(t.dataset.recap!=null){return openRecap(Number(t.dataset.recap))}
   if(t.dataset.swapOpen!=null)return openSwap(Number(t.dataset.swapOpen));
   if(t.id==='askBtn')return openAsk();
   if(t.id==='coachSettings'||t.id==='syncBtn')return openCoachSettings();
   if(t.id==='coachStart')return nextAction();
  });
  document.addEventListener('change',e=>{
   const inp=e.target;const st=inp.closest&&inp.closest('.stepper');if(!st)return;
   if(st.dataset.kind==='min'){train.draft.minutes=N(inp.value);saveDraft();return}
   const card=inp.closest('.ex-card'),line=inp.closest('.set-line');if(!card||!line)return;
   const s=train.draft.ex[Number(card.dataset.ex)][Number(line.dataset.set)];
   if(st.dataset.kind==='w')s.weight=N(inp.value);else s.reps=N(inp.value);saveDraft();
  });
  document.addEventListener('input',e=>{if(e.target.id==='trainNotes'){train.draft.notes=e.target.value;saveDraft()}});
  $('#pager').addEventListener('scroll',()=>{clearTimeout(train._s);train._s=setTimeout(updateDots,60)},{passive:true});
  $('#sheet .sheet-scrim').addEventListener('click',()=>closeSheet());
  document.addEventListener('keydown',e=>{
   const sheet=$('#sheet');if(sheet.hidden)return;
   if(e.key==='Escape'){e.preventDefault();closeSheet();return}
   if(e.key==='Tab'){const f=$$('button,[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])',$('.sheet-panel')).filter(x=>!x.disabled&&x.offsetParent!==null);if(!f.length)return;const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){z.focus();e.preventDefault()}else if(!e.shiftKey&&document.activeElement===z){a.focus();e.preventDefault()}}
  });
  // Sheet drag-to-dismiss
  let dy=0,startY=null;const panel=$('.sheet-panel');
  $('.sheet-grab').parentElement.addEventListener('pointerdown',e=>{if(e.target.closest('.sheet-body'))return;startY=e.clientY;dy=0;panel.style.transition='none'});
  window.addEventListener('pointermove',e=>{if(startY==null)return;dy=Math.max(0,e.clientY-startY);panel.style.transform='translateY('+dy+'px)'});
  window.addEventListener('pointerup',()=>{if(startY==null)return;panel.style.transition='';panel.style.transform='';if(dy>110)closeSheet();startY=null});
  // Keep screens in sync with legacy saves and other tabs
  const basePersist=window.persist;
  if(typeof basePersist==='function')window.persist=function(){const r=basePersist.apply(this,arguments);clearTimeout(window.__fosR);window.__fosR=setTimeout(()=>{if($('#sheet').hidden)refresh();queueCoachUpload()},60);return r};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();coachCycle()}});
  window.addEventListener('online',coachCycle);
  if(ro)ro.observe($('#chartBox'));
 }
 function handleAction(a){if(a==='checkin')return openQuickLog();if(a==='train')return nextAction();if(a==='protein')return openProtein();if(a==='food')return show('food')}
 function init(){
  if(!$('#app'))return;
  document.body.classList.add('shell');
  deferRenderer('renderNutrition');
  // One icon language: line icons on buttons instead of emoji.
  [['groceryBtn','cart','Groceries'],['weekBtn','calendar','Full week'],['recapBtn','bars','Weekly review'],['askBtn','chat','Ask']].forEach(([id,ic,t])=>{const b=document.getElementById(id);if(b)b.innerHTML=icon(ic)+'<span>'+t+'</span>'});
  wire();
  $$('.posture-item').forEach(it=>{if(it.dataset.demo)return;const b=$('b',it);if(!b)return;const name=b.textContent.replace(/^\d+\.\s*/,'');if(/progression/i.test(name))return;const box=document.createElement('div');box.className='posture-demo';box.setAttribute('aria-hidden','true');box.innerHTML=DEMO.svg(name,{size:58});const txt=document.createElement('div');[...it.childNodes].forEach(n=>txt.appendChild(n));it.append(box,txt);it.dataset.demo='1'});
  let start='home';try{const s=sessionStorage.getItem('fos_screen');if(['home','food','trends'].includes(s)||(s==='session'&&savedFlow()))start=s}catch(e){}
  try{const go=new URLSearchParams(location.search).get('go');if(go==='train'){start='home';if(dayIdx()<5||savedFlow())setTimeout(nextAction,100)};if(go==='checkin')setTimeout(openQuickLog,400)}catch(e){}
  show(start);
  if(!prof().onboarded&&!db.daily.length&&!db.workouts.length)setTimeout(()=>openProfile(true),600);
  coachCycle();
  setInterval(()=>{if(!document.hidden&&current==='home')renderers.home()},60000);
 }
 window.FitnessOSApp={sessionExercises,bedPlan,sessionTypeFor,handleAction,openProfile,openProtein,readiness,projection,stepFloor,muscleSets,sessionPRs,programWeek,isDeloadWeek,hipFlare,hrZone,todayFacts,openMore,nextStrengthDate,openRecap,openAsk,signals,weekStats,needsDeload,show,refresh,buildSummary,validatePlan,recommend,sufficiency,targets,activePlan,openSheet,closeSheet};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
