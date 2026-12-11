/* =====================================================================
   FITNESS OS · device features
   - Health Connect sync (Android app): steps, sleep, resting HR, weight
   - Smart reminders (Android app): skipped automatically once done
   - Blood-pressure monitoring week with prescriber report
   - Installable offline web app (service worker)
   Manual entries always win: synced values only fill empty fields, or
   fields that were filled by an earlier sync.
   ===================================================================== */
(function(){
 'use strict';
 const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const N=v=>{if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)?n:null};
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)};
 const nice=s=>new Date(s+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
 const toastSafe=m=>{try{if(typeof toast==='function')toast(m)}catch(e){}};
 const ls={get(k,f){try{const v=localStorage.getItem(k);return v==null?f:JSON.parse(v)}catch(e){return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
 const Cap=window.Capacitor;
 const native=!!(Cap&&typeof Cap.isNativePlatform==='function'&&Cap.isNativePlatform());
 const plugin=name=>{if(!native)return null;try{return (Cap.Plugins&&Cap.Plugins[name])||(Cap.registerPlugin?Cap.registerPlugin(name):null)}catch(e){return null}};
 const App=()=>window.FitnessOSApp||{};

 /* ------------------------------------------------------------------
    Health Connect
    ------------------------------------------------------------------ */
 const HC_KEY='fos_health_connect_v1'; // device-only, never exported
 const FIELD_MAP={steps:'steps',sleepHours:'sleep',restingHeartRate:'rhr',weightLb:'weight',systolic:'sys',diastolic:'dia',bodyFat:'bodyFat'};
 const LIMITS={steps:[0,100000],sleep:[0,24],rhr:[25,240],weight:[80,600],sys:[60,280],dia:[30,180],bodyFat:[3,70]};
 // Google Health is the renamed Fitbit app; Google Fit is listed in case older data exists.
 const GOOGLE_HEALTH=['com.fitbit.FitbitMobile','com.google.android.apps.fitness'];
 const isGoogle=pkg=>GOOGLE_HEALTH.includes(pkg);
 function hcState(){return {enabled:false,lastSync:null,lastError:'',imported:0,source:'google-first',seen:{},...ls.get(HC_KEY,{})}}
 function pickValues(row,mode){
  // mode: 'google-only' | 'google-first' | 'any'
  const srcs=Array.isArray(row.sources)?row.sources:[],g=srcs.filter(x=>isGoogle(x.package)),others=srcs.filter(x=>!isGoogle(x.package));
  const out={};
  Object.keys(FIELD_MAP).forEach(f=>{
   const from=list=>{for(const s of list){const v=N(s[f]);if(v!==null)return v}return null};
   let v=from(g);
   if(v===null&&mode!=='google-only'){v=f==='steps'&&N(row.steps)!==null?N(row.steps):from(others)}
   if(v!==null&&mode==='any'&&f==='steps'&&N(row.steps)!==null)v=N(row.steps); // Health Connect's de-duplicated total
   if(v!==null)out[f]=v;
  });
  if(!srcs.length&&mode!=='google-only')Object.keys(FIELD_MAP).forEach(f=>{const v=N(row[f]);if(v!==null&&out[f]===undefined)out[f]=v});
  return out;
 }
 function mergeHealthDays(days,mode){
  // Returns number of fields changed. Pure data merge, testable without a phone.
  mode=mode||hcState().source||'google-first';
  let changed=0;const t=today();
  (Array.isArray(days)?days:[]).forEach(row=>{
   if(!row||!validISODate(row.date)||row.date>t)return;
   const vals=pickValues(row,mode);
   if(N(vals.systolic)===null||N(vals.diastolic)===null){delete vals.systolic;delete vals.diastolic}
   let ix=db.daily.findIndex(x=>x.date===row.date);
   const rec=ix>=0?{...db.daily[ix]}:{date:row.date};
   const src={...(rec.hcSync||{})};let touched=false;
   Object.entries(FIELD_MAP).forEach(([from,to])=>{
    const v=N(vals[from]);if(v===null)return;
    const [lo,hi]=LIMITS[to];if(v<lo||v>hi)return;
    if(to==='steps'&&v===0)return;
    const cur=N(rec[to]),manual=cur!==null&&!src[to];
    if(manual)return; // never overwrite something you typed
    const val=to==='sleep'?Math.round(v*100)/100:(to==='weight'||to==='bodyFat')?Math.round(v*10)/10:Math.round(v);
    if(cur!==val){rec[to]=val;src[to]=1;touched=true;changed++}
   });
   if(touched){rec.hcSync=src;if(ix>=0)db.daily[ix]=rec;else db.daily.push(rec)}
  });
  if(changed){db.daily=dedupeDailyRecords(db.daily);persist()}
  return changed;
 }
 // Typing a different value by hand takes that field over from Health Connect.
 const baseSaveDaily=window.saveDaily;
 if(typeof baseSaveDaily==='function'){
  window.saveDaily=function(){
   const date=((document.getElementById('dDate')||{}).value)||today();
   const prev={...(db.daily.find(v=>v.date===date)||{})};
   const r=baseSaveDaily.apply(this,arguments);
   try{const x=db.daily.find(v=>v.date===date);
    if(x&&x.hcSync){let changed=false;Object.values(FIELD_MAP).forEach(k=>{if(x.hcSync[k]&&N(prev[k])!==N(x[k])){delete x.hcSync[k];changed=true}});if(changed)localStorage.setItem(KEY,JSON.stringify(db))}}catch(e){}
   return r};
 }
 let syncing=false;
 async function healthSync(manual){
  const H=plugin('FitnessHealth'),st=hcState();
  if(!H||!st.enabled||syncing)return {skipped:true};
  // Opening the app repeatedly shouldn't re-read Health Connect each time: auto-sync at most every 10 minutes.
  if(!manual&&st.lastSync&&Date.now()-new Date(st.lastSync).getTime()<10*60*1000&&!st.lastError)return {skipped:true,recent:true};
  syncing=true;
  try{
   const res=await H.readDays({days:manual?30:7});
   const seen={...(st.seen||{})};(res&&res.days||[]).forEach(d=>(d.sources||[]).forEach(x=>{seen[x.package]=x.label||x.package}));
   const changed=mergeHealthDays(res&&res.days,st.source);
   ls.set(HC_KEY,{...st,seen,lastSync:new Date().toISOString(),lastError:'',imported:(st.imported||0)+changed});
   if(manual)toastSafe(changed?'Google Health: '+changed+' values updated.':'Google Health: already up to date.');
   if(changed&&App().refresh)App().refresh();
   return {changed};
  }catch(e){ls.set(HC_KEY,{...st,lastError:String(e.message||e)});if(manual)toastSafe('Health Connect sync failed: '+(e.message||e));return {error:e}}
  finally{syncing=false}
 }
 async function healthConnect(){
  const H=plugin('FitnessHealth');if(!H)return;
  const s=await H.status();
  if(s.availability!=='available'){toastSafe(s.availability==='update_required'?'Update Health Connect from the Play Store first.':'Health Connect is not available on this phone.');if(s.availability==='update_required')H.openSettings();return}
  const r=await H.requestAccess();
  if(r&&r.granted&&r.granted.any){ls.set(HC_KEY,{...hcState(),enabled:true});await healthSync(true)}
  else toastSafe('No Health Connect access granted.');
 }

 /* ------------------------------------------------------------------
    Reminders (Android app, local notifications)
    ------------------------------------------------------------------ */
 const REM_KEY='fos_reminders_v1';
 const REM_DEFAULT={checkin:{on:true,time:'09:00'},workout:{on:true,time:'19:00'},food:{on:false,time:'20:30'},bp:{on:true,am:'07:30',pm:'21:00'},winddown:{on:true,lead:45,lightsOut:true},protein:{on:true,time:'18:00'}};
 const remPrefs=()=>{const p=ls.get(REM_KEY,{});return {checkin:{...REM_DEFAULT.checkin,...p.checkin},workout:{...REM_DEFAULT.workout,...p.workout},food:{...REM_DEFAULT.food,...p.food},bp:{...REM_DEFAULT.bp,...p.bp},winddown:{...REM_DEFAULT.winddown,...p.winddown},protein:{...REM_DEFAULT.protein,...p.protein},enabled:!!p.enabled}};
 const bedPlanFor=date=>{try{const A=window.FitnessOSApp;if(A&&A.bedPlan)return A.bedPlan(date)}catch(e){}const b=db.profile&&db.profile.bedtime;const bed=/^\d{2}:\d{2}$/.test(b||'')?b:'23:00';return {bed,label:bed,shift:0,why:'',wake:null,target:7.5}};
 const bedtime=()=>bedPlanFor().label;
 function bedReminders(date,i,p,push){
  // Wind-down (lead minutes before bed) and lights-out, worded with tomorrow's plan and recent sleep.
  if(!p.winddown.on)return;
  const bp=bedPlanFor(date),lead=[30,45,60,90].includes(Number(p.winddown.lead))?Number(p.winddown.lead):45;
  let tomorrow='';try{const A=window.FitnessOSApp,ty=A&&A.sessionTypeFor?A.sessionTypeFor(addDays(date,1)):WEEK[dayIdx(addDays(date,1))];tomorrow=/recovery/i.test(ty)?'Recovery day tomorrow.':ty+' tomorrow.'}catch(e){}
  const hrs=bp.wake?' for '+bp.target+' h before your '+fmtClock(bp.wake)+' alarm':'';
  push('winddown',8,at(date,minus(bp.bed,lead)),'Wind down · bed by '+bp.label,(bp.shift?'Bed '+bp.shift+' min earlier tonight: your last 3 nights averaged '+(Math.round(bp.avg*10)/10)+' h. ':'')+'Dim lights, screens away'+hrs+'. '+tomorrow);
  if(p.winddown.lightsOut)push('lightsout',0,at(date,bp.bed),'Lights out','Phone on the charger, away from the bed. '+(bp.wake?'Alarm '+fmtClock(bp.wake)+'.':''));
 }
 const fmtClock=h=>{try{return new Date('2000-01-01T'+h).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}catch(e){return h}};
 function minus(hhmm,min){const [h,m]=hhmm.split(':').map(Number);let t=(h*60+m-min+1440)%1440;return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
 const WEEK=['Upper A','Easy conditioning','Upper B','Easy conditioning','Upper C','Recovery','Recovery'];
 const dayIdx=s=>(new Date(s+'T12:00:00').getDay()+6)%7;
 function doneFlags(date){
  const rec=db.daily.find(x=>x.date===date)||{};
  let meals=0;try{const st=getNutritionState(),di=dayIdx(date);nutritionPlan[di].meals.forEach((m,mi)=>{if(st[nutritionMealKey(date,di,mi)]===true)meals++})}catch(e){}
  const bp=bpState(),bpr=bp&&bp.readings?bp.readings.filter(r=>r.date===date):[];
  return {checkin:N(rec.weight)!==null||N(rec.sleep)!==null,workout:db.workouts.some(w=>w.date===date),meals,bpAm:bpr.some(r=>r.slot==='am'),bpPm:bpr.some(r=>r.slot==='pm')};
 }
 function at(date,hhmm){const [h,m]=String(hhmm||'09:00').split(':').map(Number);const d=new Date(date+'T00:00:00');d.setHours(h||0,m||0,0,0);return d}
 function reminderPlan(now){
  // The next 7 days of reminders, skipping anything already done.
  const p=remPrefs(),out=[],t=iso(now),bp=bpState();
  for(let i=0;i<7;i++){
   const date=addDays(t,i),f=i===0?doneFlags(date):{},di=dayIdx(date),type=WEEK[di],base=20000+i*10;
   const push=(k,o,when,title,body)=>{if(when>now)out.push({id:base+o,title,body,at:when,extra:{k,date}})};
   if(p.checkin.on&&!f.checkin)push('checkin',1,at(date,p.checkin.time),'Morning check-in','Weight and sleep: one minute keeps your coach accurate.');
   if(p.workout.on&&!f.workout&&!/recovery/i.test(type))push('workout',2,at(date,p.workout.time),/conditioning/i.test(type)?'Easy conditioning today':type+' today',/conditioning/i.test(type)?'20–30 min at a talk-test pace.':'Your next loads are ready in Train.');
   if(p.checkin.on&&dayIdx(date)===6&&!(i===0&&hipDoneThisWeek()))push('hip',6,at(date,'10:30'),'Weekly hip check','30 seconds: rate stiffness, pain and putting on socks.');
   if(p.checkin.on&&dayIdx(date)===6){let lp='';try{lp=localStorage.getItem('fitnessOS_last_photo')||''}catch(e){}if(!lp||lp<addDays(date,-27))push('photo',7,at(date,'10:45'),'Monthly progress photo','Front and side, same spot and light. Stays on your phone.')}
   bedReminders(date,i,p,push);
   if(p.protein.on){let pr=null,goal=180;try{const A=window.FitnessOSApp;if(i===0&&A&&A.todayFacts){pr=A.todayFacts().protein;goal=A.targets().protein}}catch(e){}if(i>0||pr===null||pr<goal*0.55)push('protein',9,at(date,p.protein.time),'Protein check',i===0&&pr!==null?(goal-pr)+' g to go. A shake, Greek yogurt or tuna closes most of it.':'Halfway through the day: are you on pace for your protein?')}
   if(p.food.on&&(f.meals||0)<3)push('food',3,at(date,p.food.time),'Fuel check','Tick the meals you ate so protein and calories stay on track.');
   if(p.bp.on&&bp&&bp.start&&date>=bp.start&&date<=addDays(bp.start,6)&&!bp.done){
    if(!f.bpAm)push('bpam',4,at(date,p.bp.am),'BP reading (morning)','Sit 5 minutes, then 2 readings 1 minute apart. Before caffeine and breakfast.');
    if(!f.bpPm)push('bppm',5,at(date,p.bp.pm),'BP reading (evening)','Sit 5 minutes, then 2 readings 1 minute apart.');
   }
  }
  return out;
 }
 let remTimer=0,lastRemSig='';
 function scheduleReminders(){clearTimeout(remTimer);remTimer=setTimeout(applyReminders,800)}
 async function applyReminders(){
  const L=plugin('LocalNotifications');if(!L)return;
  const p=remPrefs();
  try{
   // Skip the native cancel/reschedule when nothing about the next week of reminders changed.
   const sig=p.enabled?JSON.stringify(reminderPlan(new Date()).map(n=>[n.id,+n.at,n.title,n.body])):'off';
   if(sig===lastRemSig)return;
   const pending=await L.getPending();const mine=(pending.notifications||[]).filter(n=>n.id>=20000&&n.id<20100);
   if(mine.length)await L.cancel({notifications:mine.map(n=>({id:n.id}))});
   lastRemSig=sig;
   if(!p.enabled)return;
   const list=reminderPlan(new Date());
   if(list.length)await L.schedule({notifications:list.map(n=>({id:n.id,title:n.title,body:n.body,schedule:{at:n.at,allowWhileIdle:true},extra:n.extra,smallIcon:'ic_stat_fitness',iconColor:'#B9F26E'}))});
  }catch(e){console.warn('Reminder scheduling failed',e)}
 }
 async function enableReminders(on){
  const L=plugin('LocalNotifications');if(!L)return false;
  if(on){const perm=await L.requestPermissions();if(perm.display!=='granted'){toastSafe('Notifications are blocked. Allow them in Android settings.');return false}}
  ls.set(REM_KEY,{...ls.get(REM_KEY,{}),enabled:on});await applyReminders();return true;
 }

 /* ------------------------------------------------------------------
    Blood-pressure monitoring week
    Protocol: 2 readings 1 minute apart, morning and evening, 7 days.
    The average excludes day 1.
    ------------------------------------------------------------------ */
 function bpState(){const s=db.profile&&db.profile.bpWeek;return s&&typeof s==='object'&&validISODate(s.start)?s:null}
 function bpSave(s){db.profile.bpWeek=s;persist()}
 function bpStats(s){
  const rs=(s&&s.readings||[]).filter(r=>N(r.sys)!==null&&N(r.dia)!==null);
  const counted=rs.filter(r=>r.date!==s.start);
  const avg=a=>a.length?{sys:Math.round(a.reduce((x,r)=>x+N(r.sys),0)/a.length),dia:Math.round(a.reduce((x,r)=>x+N(r.dia),0)/a.length),n:a.length}:null;
  const days=new Set(rs.map(r=>r.date));
  const dayNum=d=>Math.round((new Date(d+'T12:00:00')-new Date(s.start+'T12:00:00'))/864e5)+1;
  const pulse=counted.map(r=>N(r.pulse)).filter(v=>v!==null);
  return {all:rs,counted,overall:avg(counted),am:avg(counted.filter(r=>r.slot==='am')),pm:avg(counted.filter(r=>r.slot==='pm')),pulse:pulse.length?Math.round(pulse.reduce((a,b)=>a+b,0)/pulse.length):null,daysLogged:days.size,expected:28,dayNum,high:rs.filter(r=>N(r.sys)>=180||N(r.dia)>=120)};
 }
 function bpDayAverageToDaily(date){
  const s=bpState();if(!s)return;
  const rs=(s.readings||[]).filter(r=>r.date===date&&N(r.sys)!==null&&N(r.dia)!==null);if(!rs.length)return;
  const sys=Math.round(rs.reduce((a,r)=>a+N(r.sys),0)/rs.length),dia=Math.round(rs.reduce((a,r)=>a+N(r.dia),0)/rs.length);
  const ix=db.daily.findIndex(x=>x.date===date);
  if(ix>=0)db.daily[ix]={...db.daily[ix],sys,dia};else db.daily.push({date,sys,dia});
  db.daily=dedupeDailyRecords(db.daily);
 }
 function bpCurrentSlot(){return new Date().getHours()<14?'am':'pm'}
 function openBpWeek(){
  const s=bpState(),A=App();if(!A.openSheet)return;
  const t=today();
  if(!s||s.done){
   A.openSheet('Blood pressure week','<div class="form-stack"><p class="note">A 7-day home monitoring week gives your prescriber a reliable average instead of one-off readings.</p><ol class="recipe-steps"><li>Use a validated upper-arm cuff of the right size.</li><li>No caffeine, smoking or exercise for 30 minutes before. Empty your bladder.</li><li>Sit quietly for 5 minutes, back supported, feet flat, arm at heart level.</li><li>Take 2 readings 1 minute apart, every morning (before breakfast and medication) and every evening.</li><li>Day 1 is practice: the average uses days 2–7.</li></ol>'+(s&&s.done?'<p class="note">Your last week ran from '+esc(nice(s.start))+'. Starting a new one keeps the old readings in your daily history.</p>':'')+'<div class="field"><label for="bpStart">Start date</label><input id="bpStart" type="date" value="'+t+'"></div><button type="button" class="btn primary" id="bpBegin">Start monitoring week</button>'+(s&&s.done?'<button type="button" class="btn secondary" id="bpLastReport">View last report</button>':'')+'</div>');
   $('#bpBegin').onclick=()=>{const v=$('#bpStart').value;if(!validISODate(v)){toastSafe('Choose a valid date.');return}bpSave({start:v,readings:[],done:false,createdAt:new Date().toISOString()});scheduleReminders();A.closeSheet(true);openBpWeek()};
   if($('#bpLastReport'))$('#bpLastReport').onclick=()=>openBpReport();
   return;
  }
  const st=bpStats(s),end=addDays(s.start,6),slot=bpCurrentSlot(),d=t<s.start?s.start:t>end?end:t;
  const grid=[0,1,2,3,4,5,6].map(i=>{const date=addDays(s.start,i),am=s.readings.filter(r=>r.date===date&&r.slot==='am').length,pm=s.readings.filter(r=>r.date===date&&r.slot==='pm').length;
   return '<div style="text-align:center;padding:8px 2px;border-radius:12px;background:'+(date===t?'var(--surface-3)':'var(--inset)')+';border:1px solid var(--line)"><small style="display:block;font-size:10.5px;color:var(--muted)">'+(i===0?'Practice':'Day '+(i+1))+'</small><b style="font-size:12px">'+new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})+'</b><div style="display:flex;gap:4px;justify-content:center;margin-top:6px"><i title="Morning" style="width:10px;height:10px;border-radius:50%;background:'+(am>=2?'var(--accent-2)':am?'var(--amber)':'var(--surface-3)')+'"></i><i title="Evening" style="width:10px;height:10px;border-radius:50%;background:'+(pm>=2?'var(--accent-2)':pm?'var(--amber)':'var(--surface-3)')+'"></i></div></div>'}).join('');
  A.openSheet('Blood pressure week','<div class="form-stack">'+
   '<p class="note">'+esc(nice(s.start))+' to '+esc(nice(end))+' · '+st.all.length+' of 28 readings'+(st.overall?' · Average so far <b>'+st.overall.sys+'/'+st.overall.dia+'</b>':'')+'</p>'+
   '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px">'+grid+'</div><p class="note" style="font-size:11.5px">Dots: morning, evening. Green = both readings done.</p>'+
   '<div class="field"><label>Reading for</label><div class="chips" role="group" aria-label="Morning or evening"><button type="button" class="chip" data-bp-slot="am" aria-pressed="'+(slot==='am')+'">Morning</button><button type="button" class="chip" data-bp-slot="pm" aria-pressed="'+(slot==='pm')+'">Evening</button><input id="bpDate" type="date" value="'+d+'" min="'+s.start+'" max="'+end+'" style="max-width:170px"></div></div>'+
   [1,2].map(n=>'<div class="formgrid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="field"><label for="bpS'+n+'">Reading '+n+' · systolic</label><input id="bpS'+n+'" type="number" inputmode="numeric" placeholder="e.g. 128"></div><div class="field"><label for="bpD'+n+'">Diastolic</label><input id="bpD'+n+'" type="number" inputmode="numeric" placeholder="e.g. 82"></div><div class="field"><label for="bpP'+n+'">Pulse (optional)</label><input id="bpP'+n+'" type="number" inputmode="numeric" placeholder="bpm"></div></div>').join('')+
   '<button type="button" class="btn primary" id="bpSave">Save readings</button>'+
   '<div class="actions" style="margin-top:0"><button type="button" class="btn secondary" id="bpReport">Report for prescriber</button><button type="button" class="btn danger" id="bpStop">End week</button></div>'+
   '<p class="note" style="font-size:12px">If a reading is 180/120 or higher, wait 1 minute and repeat. If it stays that high, get urgent medical advice. Call emergency services for chest pain, shortness of breath, weakness, numbness, vision change or trouble speaking.</p></div>');
  let cur=slot;
  const fill=()=>{const date=$('#bpDate').value,rs=s.readings.filter(r=>r.date===date&&r.slot===cur).sort((a,b)=>a.n-b.n);[1,2].forEach(n=>{const r=rs.find(x=>x.n===n)||{};$('#bpS'+n).value=r.sys??'';$('#bpD'+n).value=r.dia??'';$('#bpP'+n).value=r.pulse??''})};
  $$('[data-bp-slot]').forEach(b=>b.onclick=()=>{cur=b.dataset.bpSlot;$$('[data-bp-slot]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));fill()});
  $('#bpDate').onchange=fill;fill();
  $('#bpSave').onclick=()=>{
   const date=$('#bpDate').value;if(!validISODate(date)||date<s.start||date>end||date>today()){toastSafe('Choose a date within the week, not in the future.');return}
   const rows=[];for(const n of [1,2]){const sys=N($('#bpS'+n).value),dia=N($('#bpD'+n).value),pulse=N($('#bpP'+n).value);
    if(sys===null&&dia===null)continue;
    if(sys===null||dia===null||sys<60||sys>280||dia<30||dia>180||sys<=dia){toastSafe('Check reading '+n+': enter both numbers, systolic above diastolic.');return}
    if(pulse!==null&&(pulse<25||pulse>240)){toastSafe('Check the pulse for reading '+n+'.');return}
    rows.push({date,slot:cur,n,sys,dia,pulse,time:new Date().toISOString()})}
   if(!rows.length){toastSafe('Enter at least one reading.');return}
   s.readings=s.readings.filter(r=>!(r.date===date&&r.slot===cur&&rows.some(x=>x.n===r.n))).concat(rows);
   db.profile.bpWeek=s;bpDayAverageToDaily(date);persist();scheduleReminders();
   const high=rows.some(r=>r.sys>=180||r.dia>=120);
   toastSafe(high?'Saved. That reading is very high: repeat after 1 minute and seek urgent advice if it stays there.':'Readings saved.');
   A.closeSheet(true);openBpWeek();
  };
  $('#bpReport').onclick=()=>openBpReport();
  $('#bpStop').onclick=()=>{if(!confirm('End this monitoring week? Your readings stay saved.'))return;s.done=true;bpSave(s);scheduleReminders();A.closeSheet()};
 }
 function bpReportText(s){
  const st=bpStats(s),end=addDays(s.start,6),f=v=>v?v.sys+'/'+v.dia+' mmHg ('+v.n+' readings)':'not enough readings';
  const lines=['HOME BLOOD PRESSURE MONITORING SUMMARY','Patient: Rachit Kaura','Period: '+nice(s.start)+' to '+nice(end)+' (day 1 excluded from averages)','Protocol: validated upper-arm cuff, seated after 5 min rest, 2 readings 1 min apart, morning and evening.','',
   'Overall average (days 2–7): '+f(st.overall),'Morning average: '+f(st.am),'Evening average: '+f(st.pm),'Average pulse: '+(st.pulse?st.pulse+' bpm':'not recorded'),'Readings recorded: '+st.all.length+' of 28 expected','',
   'Stimulant medication timing noted in my app: Vyvanse 50 mg at 9 AM (morning readings taken before the dose where practical).','',
   'Reference: Hypertension Canada uses a home average of 135/85 mmHg or higher as elevated. This summary is for discussion with my clinician, not a diagnosis.','','ALL READINGS'];
  st.all.slice().sort((a,b)=>(a.date+a.slot+a.n).localeCompare(b.date+b.slot+b.n)).forEach(r=>lines.push(r.date+'  '+(r.slot==='am'?'AM':'PM')+' #'+r.n+'  '+r.sys+'/'+r.dia+(r.pulse?'  pulse '+r.pulse:'')+(r.date===s.start?'  (practice day)':'')));
  return lines.join('\n');
 }
 function pdfFromLines(lines){
  // Minimal single-font PDF writer: Helvetica text, A4 pages.
  const W=595,H=842,M=50,LH=14,perPage=Math.floor((H-2*M)/LH);
  const clean=s=>String(s).replace(/[–—]/g,'-').replace(/[^\x20-\x7e]/g,'').replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
  const wrapped=[];lines.forEach(l=>{let s=String(l);if(!s){wrapped.push('');return}while(s.length>92){let k=s.lastIndexOf(' ',92);if(k<40)k=92;wrapped.push(s.slice(0,k));s=s.slice(k).trimStart()}wrapped.push(s)});
  const pages=[];for(let i=0;i<wrapped.length;i+=perPage)pages.push(wrapped.slice(i,i+perPage));
  const objs=[];const add=o=>{objs.push(o);return objs.length};
  const font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesId=add(null),kids=[];
  pages.forEach((pg,pi)=>{let y=H-M,stream='BT\n';pg.forEach((l,i)=>{const isHead=pi===0&&i===0||/^[A-Z ]{6,}$/.test(l);stream+='/'+(isHead?'F2 13':'F1 10.5')+' Tf 1 0 0 1 '+M+' '+y+' Tm ('+clean(l)+') Tj\n';y-=isHead?LH+4:LH});stream+='ET';
   const c=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');kids.push(add('<< /Type /Page /Parent '+pagesId+' 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 '+font+' 0 R /F2 '+bold+' 0 R >> >> /Contents '+c+' 0 R >>'))});
  objs[pagesId-1]='<< /Type /Pages /Kids ['+kids.map(k=>k+' 0 R').join(' ')+'] /Count '+kids.length+' >>';
  const cat=add('<< /Type /Catalog /Pages '+pagesId+' 0 R >>');
  let out='%PDF-1.4\n';const off=[];objs.forEach((o,i)=>{off.push(out.length);out+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
  const x=out.length;out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n'+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+(objs.length+1)+' /Root '+cat+' 0 R >>\nstartxref\n'+x+'\n%%EOF';
  return new Blob([out],{type:'application/pdf'});
 }
 function openBpReport(){
  const s=bpState();if(!s)return;const A=App(),st=bpStats(s),text=bpReportText(s);
  const big=v=>v?'<b style="font-size:22px">'+v.sys+'/'+v.dia+'</b>':'<b>—</b>';
  A.openSheet('BP report','<div class="summary-grid"><div><small>Overall (days 2–7)</small>'+big(st.overall)+'</div><div><small>Morning</small>'+big(st.am)+'</div><div><small>Evening</small>'+big(st.pm)+'</div></div><p class="note">'+st.all.length+' of 28 readings'+(st.pulse?' · average pulse '+st.pulse:'')+'. Hypertension Canada treats a home average of 135/85 or higher as elevated. Bring this to your prescriber; don\'t change medication on your own.</p>'+(st.high.length?'<p class="note" style="color:var(--amber)">'+st.high.length+' reading(s) were 180/120 or higher. Make sure your clinician sees these.</p>':'')+
   '<div class="actions"><button type="button" class="btn primary" id="bpPdf">Download PDF</button><button type="button" class="btn secondary" id="bpCopy">Copy as text</button></div><pre style="white-space:pre-wrap;font-size:11.5px;max-height:260px;overflow:auto;background:var(--inset);padding:12px;border-radius:12px;margin-top:12px">'+esc(text)+'</pre>');
  $('#bpPdf').onclick=()=>{
   if(native){navigator.clipboard&&navigator.clipboard.writeText(text).catch(()=>{});toastSafe('The report text was copied. Open the website version to download the PDF.');return}
   const a=document.createElement('a');a.href=URL.createObjectURL(pdfFromLines(text.split('\n')));a.download='blood-pressure-week-'+s.start+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
  $('#bpCopy').onclick=async()=>{try{await navigator.clipboard.writeText(text);toastSafe('Report copied.')}catch(e){toastSafe('Select the text below and copy it.')}};
 }

 /* ------------------------------------------------------------------
    Weekly hip check: three 0–10 self-ratings, tracked over time
    ------------------------------------------------------------------ */
 const HIP_Q=[['stiffness','Stiffness','0 = none, 10 = worst imaginable'],['pain','Pain during daily activities','Walking, stairs, getting up from a chair'],['socks','Difficulty putting on socks and shoes','0 = easy, 10 = can\'t do it']];
 function hipChecks(){return Array.isArray(db.profile.hipChecks)?db.profile.hipChecks:[]}
 function hipDoneThisWeek(){const t=today(),mon=addDays(t,-dayIdx(t));return hipChecks().some(h=>h.date>=mon)}
 function openHipCheck(){
  const A=App(),list=hipChecks(),last=list[list.length-1];
  const trend=k=>{const v=list.slice(-6).map(h=>h[k]);return v.length?v.join(' → '):'—'};
  A.openSheet('Weekly hip check','<div class="form-stack"><p class="note">Rate how your hips have felt this week. Lower is better. Takes 30 seconds and helps you and your physio see the trend.</p>'+
   HIP_Q.map(([k,l,h])=>'<div class="field"><label for="hip_'+k+'">'+esc(l)+' · <b id="hipv_'+k+'">'+(last?last[k]:3)+'</b></label><input type="range" id="hip_'+k+'" min="0" max="10" step="1" value="'+(last?last[k]:3)+'" style="min-height:44px;padding:0!important;accent-color:#b9f26e"><small>'+esc(h)+' · recent: '+esc(trend(k))+'</small></div>').join('')+
   '<div class="field"><label for="hipNote">Anything new? (optional)</label><input id="hipNote" maxlength="200" placeholder="e.g. tighter after long drive"></div>'+
   '<button type="button" class="btn primary" id="hipSave">Save this week\'s check</button>'+
   '<p class="note" style="font-size:12px">New leg weakness, numbness in the groin or saddle area, or bladder or bowel changes need prompt medical care. Lower-body loading returns only after your physio clears it.</p></div>');
  HIP_Q.forEach(([k])=>{$('#hip_'+k).oninput=e=>{$('#hipv_'+k).textContent=e.target.value}});
  $('#hipSave').onclick=()=>{const rec={date:today()};HIP_Q.forEach(([k])=>rec[k]=Number($('#hip_'+k).value));const n=$('#hipNote').value.trim();if(n)rec.note=n.slice(0,200);
   const l=hipChecks().filter(h=>h.date!==rec.date);l.push(rec);db.profile.hipChecks=l.slice(-52);
   const ix=db.daily.findIndex(x=>x.date===rec.date),hipScore=Math.round((rec.stiffness+rec.pain)/2);
   if(ix>=0){if(N(db.daily[ix].hip)===null)db.daily[ix].hip=hipScore}else db.daily.push({date:rec.date,hip:hipScore});
   db.daily=dedupeDailyRecords(db.daily);persist();
   const prev=list.length?list[list.length-1]:null,worse=prev&&HIP_Q.some(([k])=>rec[k]>=prev[k]+2);
   toastSafe(worse?'Saved. That\'s noticeably worse than last time; mention it to your physio and keep training upper-body only.':'Hip check saved.');A.closeSheet()};
 }

 /* ------------------------------------------------------------------
    Phone & reminders sheet
    ------------------------------------------------------------------ */
 let installEvt=null;
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e});
 function toggleRow(id,label,sub,on,extra){return '<div class="sync-row panel" style="grid-template-columns:minmax(0,1fr) auto"><span><b>'+esc(label)+'</b><small>'+esc(sub)+'</small>'+(extra||'')+'</span><label class="switch"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'><span aria-hidden="true"></span><em class="sr">'+esc(label)+'</em></label></div>'}
 function openDeviceSheet(){
  const A=App(),hc=hcState(),rp=remPrefs(),bp=bpState();
  const when=hc.lastSync?'Last synced '+new Date(hc.lastSync).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'}):'Not synced yet';
  let html='<div class="form-stack">';
  html+='<span class="kicker">Google Health</span>';
  if(native){
   html+=toggleRow('hcOn','Auto-fill from Google Health','Steps, sleep, resting heart rate, weight, body fat and blood pressure, read through Health Connect. Your own entries are never overwritten.',hc.enabled,'<small>'+esc(when)+(hc.lastError?' · '+esc(hc.lastError):'')+'</small>');
   const seenNames=Object.entries(hc.seen||{}).map(([p,l])=>(isGoogle(p)?'✓ ':'')+(isGoogle(p)&&p==='com.fitbit.FitbitMobile'?'Google Health':l)).join(', ');
   html+='<div class="field"><label for="hcSource">Data source</label><select id="hcSource"><option value="google-first"'+(hc.source==='google-first'?' selected':'')+'>Google Health first, other apps if missing</option><option value="google-only"'+(hc.source==='google-only'?' selected':'')+'>Google Health only</option><option value="any"'+(hc.source==='any'?' selected':'')+'>Any app (Health Connect totals)</option></select><small>'+(seenNames?'Apps found: '+esc(seenNames):'In Google Health, open Connections → Partner apps → Health Connect and allow it to share.')+'</small></div>';
   html+='<div class="actions" style="margin-top:0"><button type="button" class="btn secondary" id="hcSync">Sync now (30 days)</button><button type="button" class="btn secondary" id="hcSettings">Health Connect settings</button></div>';
  }else html+='<p class="note">Available in the Fitness OS Android app: it reads steps, sleep, resting heart rate and weight automatically.</p>';
  html+='<span class="kicker" style="margin-top:8px">Reminders</span>';
  if(native){
   html+=toggleRow('remOn','Smart reminders','Only fire if you haven\'t done the thing yet.',rp.enabled);
   const timeRow=(k,label,v)=>'<div class="formgrid" style="grid-template-columns:auto minmax(0,1fr) 120px;align-items:center"><input type="checkbox" id="r_'+k+'"'+(rp[k].on?' checked':'')+' aria-label="'+esc(label)+'" style="width:22px;height:22px;min-height:22px"><label for="r_'+k+'" style="font-size:13.5px">'+esc(label)+'</label><input type="time" id="t_'+k+'" value="'+esc(v)+'" aria-label="'+esc(label)+' time"></div>';
   html+=timeRow('checkin','Morning check-in',rp.checkin.time)+timeRow('workout','Training days',rp.workout.time)+timeRow('food','Evening fuel check',rp.food.time)+timeRow('protein','Protein pace check',rp.protein.time)+'<div class="formgrid" style="grid-template-columns:auto minmax(0,1fr) 120px;align-items:center"><input type="checkbox" id="r_winddown"'+(rp.winddown.on?' checked':'')+' aria-label="Wind-down reminder" style="width:22px;height:22px;min-height:22px"><label for="r_winddown" style="font-size:13.5px">Wind-down before bed</label><select id="t_winddown" aria-label="Minutes before bed">'+[30,45,60,90].map(m=>'<option value="'+m+'"'+(Number(rp.winddown.lead)===m?' selected':'')+'>'+m+' min</option>').join('')+'</select></div><div class="formgrid" style="grid-template-columns:auto minmax(0,1fr);align-items:center"><input type="checkbox" id="r_lightsout"'+(rp.winddown.lightsOut?' checked':'')+' style="width:22px;height:22px;min-height:22px"><label for="r_lightsout" style="font-size:13.5px">Lights-out at bedtime</label></div><p class="note" style="font-size:12px;margin:-2px 0 0">Tonight: bed by <b>'+esc(bedtime())+'</b>'+(bedPlanFor().why?' ('+esc(bedPlanFor().why)+')':'')+'. Change it in Goals &amp; profile.</p>';
   html+='<div class="formgrid" style="grid-template-columns:auto minmax(0,1fr) 100px 100px;align-items:center"><input type="checkbox" id="r_bp"'+(rp.bp.on?' checked':'')+' aria-label="BP week reminders" style="width:22px;height:22px;min-height:22px"><label for="r_bp" style="font-size:13.5px">BP week (AM / PM)</label><input type="time" id="t_bpam" value="'+esc(rp.bp.am)+'" aria-label="Morning BP time"><input type="time" id="t_bppm" value="'+esc(rp.bp.pm)+'" aria-label="Evening BP time"></div>';
  }else html+='<p class="note">Reminders work in the Android app. In a browser, notifications only arrive while the page is open.</p>';
  html+='<span class="kicker" style="margin-top:8px">Hip</span><button type="button" class="btn secondary" id="hipOpen">'+(hipDoneThisWeek()?'✓ Hip check done this week · update':'Weekly hip check (30 s)')+'</button>';
  html+='<span class="kicker" style="margin-top:8px">Blood pressure</span><button type="button" class="btn secondary" id="bpOpen">'+(bp&&!bp.done?'Continue BP monitoring week':'Start a BP monitoring week')+'</button>';
  if(!native){html+='<span class="kicker" style="margin-top:8px">Install</span>'+(installEvt?'<button type="button" class="btn secondary" id="pwaInstall">Install Fitness OS on this device</button>':'<p class="note">To install: open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>. It then opens full-screen and works offline.</p>')}
  html+='</div>';
  A.openSheet('Phone & reminders',html);
  if($('#hcOn'))$('#hcOn').onchange=async e=>{if(e.target.checked){e.target.checked=false;await healthConnect();A.closeSheet(true);openDeviceSheet()}else{ls.set(HC_KEY,{...hcState(),enabled:false});toastSafe('Health Connect auto-fill off. Already-imported values stay.')}};
  if($('#hcSync'))$('#hcSync').onclick=async()=>{if(!hcState().enabled){await healthConnect()}else await healthSync(true);A.closeSheet(true);openDeviceSheet()};
  if($('#hcSource'))$('#hcSource').onchange=async e=>{ls.set(HC_KEY,{...hcState(),source:e.target.value});if(hcState().enabled)await healthSync(true)};
  if($('#hcSettings'))$('#hcSettings').onclick=()=>{const H=plugin('FitnessHealth');if(H)H.openSettings()};
  if($('#remOn'))$('#remOn').onchange=async e=>{const ok=await enableReminders(e.target.checked);if(!ok)e.target.checked=false;else toastSafe(e.target.checked?'Reminders on.':'Reminders off.')};
  const savePrefs=()=>{const cur=ls.get(REM_KEY,{});ls.set(REM_KEY,{...cur,checkin:{on:$('#r_checkin').checked,time:$('#t_checkin').value||'09:00'},workout:{on:$('#r_workout').checked,time:$('#t_workout').value||'19:00'},food:{on:$('#r_food').checked,time:$('#t_food').value||'20:30'},bp:{on:$('#r_bp').checked,am:$('#t_bpam').value||'07:30',pm:$('#t_bppm').value||'21:00'},protein:{on:$('#r_protein').checked,time:$('#t_protein').value||'18:00'},winddown:{on:$('#r_winddown').checked,lead:Number($('#t_winddown').value)||45,lightsOut:$('#r_lightsout').checked}});scheduleReminders()};
  $$('[id^="r_"],[id^="t_"]').forEach(el=>el.addEventListener('change',savePrefs));
  $('#hipOpen').onclick=()=>{A.closeSheet(true);openHipCheck()};
  $('#bpOpen').onclick=()=>{A.closeSheet(true);openBpWeek()};
  if($('#pwaInstall'))$('#pwaInstall').onclick=async()=>{const e=installEvt;installEvt=null;e.prompt();await e.userChoice;A.closeSheet()};
 }

 /* ------------------------------------------------------------------
    Wiring
    ------------------------------------------------------------------ */
 const css=document.createElement('style');
 css.textContent='.switch{position:relative;display:inline-block;width:52px;height:32px;flex:0 0 52px}.switch input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:1}.switch span{position:absolute;inset:0;border-radius:99px;background:var(--surface-3);border:1px solid var(--line-strong);transition:background .2s}.switch span:after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .22s var(--spring,ease)}.switch input:checked+span{background:var(--accent-2)}.switch input:checked+span:after{transform:translateX(20px)}.switch input:focus-visible+span{outline:3px solid var(--focus);outline-offset:2px}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.sync-row.panel span small{display:block;font-size:11.5px;color:var(--muted);line-height:1.4;margin-top:2px}.bp-banner{display:flex;align-items:center;gap:10px}';
 document.head.appendChild(css);
 function addEntryPoints(){
  const coach=$('#coachhub');
  if(false&&coach&&!$('#deviceBtn')){
   const b=document.createElement('button');b.type='button';b.id='deviceBtn';b.className='panel sync-row tap';
   b.innerHTML='<span class="sync-dot" id="deviceDot"></span><span style="text-align:left"><b id="deviceTitle">Phone, reminders & BP week</b><small id="deviceSub"></small></span><svg viewBox="0 0 24 24" aria-hidden="true" style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2"><path d="m9 6 6 6-6 6"/></svg>';
   coach.appendChild(b);b.onclick=openDeviceSheet;
  }
  updateDeviceRow();
 }
 function updateDeviceRow(){
  const sub=$('#deviceSub'),dot=$('#deviceDot');if(!sub)return;
  const hc=hcState(),rp=remPrefs(),bp=bpState();const parts=[];
  if(bp&&!bp.done){const st=bpStats(bp);parts.push('BP week: '+st.all.length+'/28 readings')}
  if(native){parts.push(hc.enabled?'Google Health sync on':'Google Health sync off');parts.push(rp.enabled?'reminders on':'reminders off')}else parts.push('Install, Google Health sync and reminders');
  try{const ab=window.FitnessOSSync&&window.FitnessOSSync.autoStatus();if(ab&&ab.on)parts.push(ab.lastError?'backup needs attention':'auto-backup on')}catch(e){}
  sub.textContent=parts.join(' · ');dot.className='sync-dot '+((native&&hc.enabled)||(bp&&!bp.done)?'ok':'');
 }
 // Quick check-in sheet gets a BP week shortcut.
 document.addEventListener('click',e=>{
  if(e.target.closest('#quickAdd'))setTimeout(()=>{const body=$('#sheetBody');if(!body||$('#bpQuick',body))return;const b=document.createElement('button');b.type='button';b.id='bpQuick';b.className='btn secondary';b.style.cssText='width:100%;margin-top:10px';const s=bpState();const I=window.FitnessOSIcon||(()=>'');b.innerHTML=I('heart')+'<span>'+(s&&!s.done?'Log BP week reading':'Blood pressure week')+'</span>';b.onclick=()=>{App().closeSheet(true);openBpWeek()};body.appendChild(b)},60);
 },true);
 // Keep reminders, sync and the device row current.
 const basePersist=window.persist;
 if(typeof basePersist==='function')window.persist=function(){const r=basePersist.apply(this,arguments);scheduleReminders();pushWidget();updateDeviceRow();return r};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){healthSync(false);runAutoBackup();scheduleReminders();pushWidget();updateDeviceRow()}});
 // Notification taps open the right place.
 const L=plugin('LocalNotifications');
 if(L&&L.addListener)L.addListener('localNotificationActionPerformed',ev=>{const k=ev&&ev.notification&&ev.notification.extra&&ev.notification.extra.k,A=App();
  if(k==='workout'&&A.show)A.show('train');else if(k==='food'&&A.show)A.show('food');else if((k==='bpam'||k==='bppm'))openBpWeek();else if(k==='hip')openHipCheck();else if(k==='photo'&&window.FitnessOSExtras)FitnessOSExtras.openPhotos();else if(k==='checkin'){const q=$('#quickAdd');if(q)q.click()}});
 // Offline web app
 if('serviceWorker' in navigator&&location.protocol==='https:'&&location.hostname!=='localhost')window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(e=>console.warn('Service worker registration failed',e))});
 // In the Android app, browser downloads don't save anywhere, so export by copy or share.
 if(native&&typeof window.v2ExportAll==='function'){
  window.v2ExportAll=window.exportData=function(){
   const extras={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('fitnessOS_posture_done_'))extras[k]=localStorage.getItem(k)}
   let pref=null;try{pref=localStorage.getItem(V2_PREF_KEY)}catch(e){}
   const text=JSON.stringify({app:'Fitness OS',version:2,exportedAt:new Date().toISOString(),db,nutrition:localStorage.getItem(nutritionKey()),preferences:pref,extras});
   const A=App();if(!A.openSheet)return;
   A.openSheet('Export backup','<p class="note">The Android app can\'t save files directly. Copy your backup and paste it somewhere safe (a note to yourself, an email, Google Keep). To restore, use <b>Import backup</b> in the browser version, or private cloud sync.</p><div class="actions"><button type="button" class="btn primary" id="exCopy">Copy backup</button>'+(navigator.share?'<button type="button" class="btn secondary" id="exShare">Share…</button>':'')+'</div><textarea readonly rows="6" style="margin-top:12px;font-size:11px" id="exText"></textarea>');
   $('#exText').value=text;
   $('#exCopy').onclick=async()=>{try{await navigator.clipboard.writeText(text);toastSafe('Backup copied ('+Math.round(text.length/1024)+' KB).')}catch(e){$('#exText').select();toastSafe('Select all in the box and copy.')}};
   if($('#exShare'))$('#exShare').onclick=()=>navigator.share({title:'Fitness OS backup '+today(),text}).catch(()=>{});
   try{localStorage.setItem('fitnessOS_lastExport',new Date().toISOString())}catch(e){}
  };
 }
 function runAutoBackup(){try{if(window.FitnessOSSync)window.FitnessOSSync.autoBackup(false)}catch(e){}}
 // Android app draws under the status bar; if the WebView reports no safe-area inset, reserve room for it.
 function fixStatusBar(){if(!native)return;const probe=document.createElement('div');probe.style.cssText='position:fixed;top:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden';document.body.appendChild(probe);const inset=parseFloat(getComputedStyle(probe).paddingTop)||0;probe.remove();if(inset<1&&window.innerHeight>=window.screen.height-60)document.documentElement.style.setProperty('--native-top','30px')}
 /* Home-screen widget (Android app): push today's numbers; handle its buttons */
 let widgetT=0;
 function pushWidget(){clearTimeout(widgetT);widgetT=setTimeout(()=>{const H=plugin('FitnessHealth'),A=window.FitnessOSApp;if(!H||!H.setWidget||!A||!A.todayFacts)return;try{
  const f=A.todayFacts(),t=A.targets(),rd=A.readiness&&A.readiness(),pj=A.projection&&A.projection();
  const kg=v=>Math.round(v).toLocaleString();
  H.setWidget({title:(rd?{green:'🟢 ',amber:'🟡 ',red:'🔴 '}[rd.level]+rd.label:'Fitness OS')+' · '+new Date().toLocaleDateString(undefined,{weekday:'short'}),
   ring1:'Check-in\n'+(f.checkin?'✓ Done':'—'),ring2:'Move\n'+(f.workout?'✓ '+f.workout.type.split(' ')[0]:kg(f.steps||0)+'/'+kg(t.steps)),ring3:'Fuel\n'+(f.protein||0)+'/'+t.protein+' g',ring4:'Reset\n'+(f.posture?'✓ Done':'—'),
   line1:(N((db.daily.filter(d=>N(d.weight)!==null).sort((a,b)=>a.date.localeCompare(b.date)).pop()||{}).weight)?'Weight '+(db.daily.filter(d=>N(d.weight)!==null).sort((a,b)=>a.date.localeCompare(b.date)).pop().weight)+' lb':'No weigh-in yet')+(pj&&pj.eta?' · goal by '+new Date(pj.eta+'T12:00:00').toLocaleDateString(undefined,{month:'short',year:'numeric'}):'')}).catch(()=>{});
 }catch(e){}},600)}
 async function widgetActions(){const H=plugin('FitnessHealth'),A=window.FitnessOSApp;if(!H||!H.takeLaunchAction)return;
  try{const r=await H.takeLaunchAction();if(r&&r.action&&A&&A.handleAction)setTimeout(()=>A.handleAction(r.action),500)}catch(e){}
  try{H.addListener&&H.addListener('widgetAction',e=>{if(e&&e.action&&A&&A.handleAction)A.handleAction(e.action)})}catch(e){}}
 function init(){fixStatusBar();addEntryPoints();setTimeout(runAutoBackup,4000);healthSync(false);scheduleReminders();pushWidget();widgetActions()}
 window.FitnessOSDevice={scheduleReminders,pushWidget,openHipCheck,hipDoneThisWeek,mergeHealthDays,pickValues,reminderPlan,bpStats,bpReportText,pdfFromLines,openBpWeek,openDeviceSheet,healthSync};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,50),{once:true});else setTimeout(init,50);
})();
