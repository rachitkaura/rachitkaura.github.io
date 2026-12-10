/* ARISE Fitness OS progression + adaptive training layer.
   All progression state lives inside db.profile.arise, so it follows existing
   local backup, import/export and encrypted cloud-sync paths. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const rankTable=[['E',0],['D',500],['C',1500],['B',3500],['A',7000],['S',12000]];
 const rankForXP=xp=>rankTable.slice().reverse().find(r=>xp>=r[1])||rankTable[0];
 const nextRank=xp=>rankTable.find(r=>xp<r[1])||null;
 const safe=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const mondayOf=date=>{const d=new Date(date+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d)};
 const weekStart=()=>mondayOf(today());
 function state(){
  db.profile=db.profile&&typeof db.profile==='object'?db.profile:{};
  let s=db.profile.arise;
  if(!s||typeof s!=='object'||Array.isArray(s))s={xp:0,claimed:{},weeklyClaims:{},achievements:[],createdAt:new Date().toISOString()};
  s.xp=Number.isFinite(Number(s.xp))?Math.max(0,Math.floor(Number(s.xp))):0;
  s.claimed=s.claimed&&typeof s.claimed==='object'?s.claimed:{};
  s.weeklyClaims=s.weeklyClaims&&typeof s.weeklyClaims==='object'?s.weeklyClaims:{};
  s.achievements=Array.isArray(s.achievements)?s.achievements:[];
  db.profile.arise=s;
  return s;
 }
 function saveState(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){console.warn('ARISE progression could not be saved',e)}}
 function mealCompletionBits(nutrition,day,date){
  let bits=0;
  nutritionPlan[day].meals.forEach((m,i)=>{if(nutrition[nutritionMealKey(date,day,i)]===true)bits|=1<<i});
  return bits;
 }
 function dayFacts(){
  const date=today(),day=(new Date().getDay()+6)%7;
  const checkin=db.daily.some(x=>x.date===date&&isCheckinRecord(x));
  const workout=db.workouts.some(x=>x.date===date);
  const posture=localStorage.getItem(postureStorageKey())==='1';
  const nutrition=getNutritionState(),mealDate=nutritionWeekDate(day),mealBits=mealCompletionBits(nutrition,day,mealDate);
  const meals=mealBits.toString(2).replace(/0/g,'').length;
  const daily=db.daily.find(x=>x.date===date)||{};
  const movement=Number(daily.steps)>=8000;
  return {date,day,checkin,workout,posture,meals,mealBits,movement,steps:Number(daily.steps)||0};
 }
 function questDefs(f){
  return [
   {id:'checkin',title:'Hunter status report',detail:'Log today’s key check-in',xp:20,done:f.checkin,action:'daily',actionLabel:'LOG'},
   {id:'move',title:'Train or move',detail:f.workout?'Strength or conditioning session logged':f.movement?f.steps.toLocaleString()+' steps logged · target reached':Math.min(f.steps,8000).toLocaleString()+'/8,000 steps · a session also counts',xp:35,done:f.workout||f.movement,action:f.workout?'workout':f.movement?'daily':(f.day===0||f.day===2||f.day===4?'workout':'daily'),actionLabel:f.workout?'VIEW':f.movement?'STEPS':'START'},
   {id:'food',title:'Fuel the hunter',detail:f.meals+'/4 planned meals completed',xp:f.meals*8,done:f.meals===4,partial:f.meals>0,action:'nutrition',actionLabel:'FOOD'},
   {id:'posture',title:'Desk-reset protocol',detail:'Complete today’s posture reset',xp:15,done:f.posture,action:'posture',actionLabel:'RESET'}
  ];
 }
 function awardCompleted(f,defs){
  const s=state(),day=s.claimed[f.date]||(s.claimed[f.date]={});
  let changed=false,earned=0,revoked=0;
  defs.forEach(q=>{
   if(q.id==='food'){
    const previous=day.food===true?15:(Number(day.food)||0);
    const current=f.mealBits&15;
    const added=f.mealBits&(~previous)&15;
    const removed=previous&(~f.mealBits)&15;
    if(current!==previous){day.food=current;changed=true}
    const addedCount=added.toString(2).replace(/0/g,'').length;
    const removedCount=removed.toString(2).replace(/0/g,'').length;
    earned+=addedCount*8;revoked+=removedCount*8;
   }else{
    const previouslyClaimed=day[q.id]===true;
    if(q.done&&!previouslyClaimed){day[q.id]=true;earned+=q.xp;changed=true}
    else if(!q.done&&previouslyClaimed){delete day[q.id];revoked+=q.id==='checkin'?20:q.id==='move'?35:q.id==='posture'?15:0;changed=true}
   }
  });
  if(changed||earned||revoked){s.xp=Math.max(0,s.xp+earned-revoked);saveState()}
  return earned-revoked;
 }
 function completedWeekReview(){
  const end=new Date(weekStart()+'T12:00:00');end.setDate(end.getDate()-1);
  const start=new Date(end);start.setDate(start.getDate()-6);
  const from=iso(start),to=iso(end);
  const records=db.daily.filter(x=>x.date>=from&&x.date<=to),days=records.filter(isCheckinRecord).length;
  const workouts=db.workouts.filter(x=>x.date>=from&&x.date<=to&&['Upper A','Upper B','Upper C'].includes(x.type)).length;
  const nutrition=getNutritionState();let meals=0;
  Object.keys(nutrition).forEach(k=>{const m=k.match(/^m_(\d{4}-\d{2}-\d{2})_/);if(m&&m[1]>=from&&m[1]<=to&&nutrition[k]===true)meals++});
  const adherence=Math.min(100,Math.round((Math.min(3,workouts)/3*40)+(Math.min(7,days)/7*30)+(Math.min(28,meals)/28*30)));
  return {from,to,days,workouts,meals,adherence};
 }
 function weeklyBonus(){
  const s=state(),review=completedWeekReview(),key=review.from;
  if(s.weeklyClaims[key])return false;
  if(review.adherence>=80){s.weeklyClaims[key]=true;s.xp+=100;saveState();return true}
  return false;
 }
 function stats(){
  const strength=db.workouts.filter(w=>['Upper A','Upper B','Upper C'].includes(w.type));
  const conditioning=db.workouts.filter(w=>/conditioning/i.test(w.type));
  const sets=strength.reduce((n,w)=>n+(w.exercises||[]).reduce((a,e)=>a+(e.sets||[]).length,0),0);
  const activeDays=new Set(Object.keys(state().claimed).filter(d=>Object.values(state().claimed[d]||{}).some(Boolean))).size;
  return [
   ['MIGHT',Math.min(99,Math.floor(strength.length*2+sets/3)),'Strength sessions & logged sets'],
   ['ENDURANCE',Math.min(99,conditioning.length*4+Math.floor((db.daily.reduce((n,d)=>n+(Number(d.steps)||0),0))/10000)),'Conditioning & recorded movement'],
   ['VITALITY',Math.min(99,Math.floor(db.daily.filter(d=>d.sleep!==''&&d.sleep!=null).length*1.5)),'Recovery check-in consistency'],
   ['DISCIPLINE',Math.min(99,activeDays*2),'Days with completed quests']
  ];
 }
 function streakCount(endDate,claims){
  let count=0;const d=new Date(endDate+'T12:00:00');
  if(!claims[iso(d)]||!Object.values(claims[iso(d)]||{}).some(Boolean))d.setDate(d.getDate()-1);
  for(let i=0;i<366;i++){const key=iso(d),entry=claims[key];if(!entry||!Object.values(entry).some(Boolean))break;count++;d.setDate(d.getDate()-1)}
  return count;
 }
 function checkAchievements(){
  const s=state(),workouts=db.workouts.filter(w=>['Upper A','Upper B','Upper C'].includes(w.type)).length;
  const nutrition=getNutritionState(),mealCount=Object.keys(nutrition).filter(k=>/^m_\d{4}-\d{2}-\d{2}_/.test(k)&&nutrition[k]===true).length;
  const streak=streakCount(today(),s.claimed),unlocked=new Set(s.achievements.map(a=>a.id));
  const defs=[
   {id:'first-session',name:'First Awakening',detail:'Log your first strength session.',done:workouts>=1},
   {id:'seven-day-streak',name:'Seven-Day Resolve',detail:'Complete a quest on seven consecutive days.',done:streak>=7},
   {id:'ten-strength',name:'Battle-Tested',detail:'Log ten strength sessions.',done:workouts>=10},
   {id:'hundred-meals',name:'Fuel Master',detail:'Complete 100 planned meal blocks.',done:mealCount>=100},
   {id:'d-rank',name:'Awakened Hunter',detail:'Reach D rank.',done:s.xp>=500}
  ];
  const fresh=defs.filter(a=>a.done&&!unlocked.has(a.id));
  if(fresh.length){fresh.forEach(a=>s.achievements.push({id:a.id,name:a.name,detail:a.detail,unlockedAt:today()}));s.xp+=fresh.length*50;saveState()}
  return {all:defs,streak,fresh};
 }
 function nutritionCoach(){
  const root=$('ariseNextMeal');if(!root)return;
  const day=(new Date().getDay()+6)%7,date=nutritionWeekDate(day),nutrition=getNutritionState(),meals=nutritionPlan[day].meals;
  let kcal=0,protein=0;const remaining=[];
  meals.forEach((m,i)=>{if(nutrition[nutritionMealKey(date,day,i)]===true){kcal+=m[2];protein+=m[3]}else remaining.push({m,i})});
  const calorieTarget=Number(db.profile.calories)||2300,proteinTarget=Number(db.profile.protein)||180;
  const kcalLeft=calorieTarget-kcal,proteinLeft=proteinTarget-protein;
  if(!remaining.length){root.innerHTML='<b>DAILY FOOD PLAN CLEARED</b><p>All four planned meal blocks are complete. Your estimated intake: '+kcal+' kcal · '+protein+' g protein.</p>';return}
  if(kcalLeft<=0){root.innerHTML='<b>DAILY TARGET CHECK</b><p>Logged meals total '+kcal+' kcal and '+protein+' g protein. The planned meals are still available; use hunger, nutrition quality and your clinician’s guidance rather than skipping food to satisfy a number.</p>';return}
  const fitting=remaining.filter(x=>x.m[2]<=kcalLeft),pool=fitting.length?fitting:remaining;
  const best=pool.slice().sort((a,b)=>(b.m[3]/Math.max(1,b.m[2]))-(a.m[3]/Math.max(1,a.m[2])))[0];
  root.innerHTML='<div class="arise-nextmeal-top"><b>BEST NEXT MEAL</b><span>'+Math.max(0,kcalLeft)+' kcal · '+Math.max(0,proteinLeft)+' g protein remaining</span></div><p>'+safe(best.m[0].replace(/^Meal [12] · |^Snack [12] · /,''))+' · '+best.m[3]+' g protein · '+best.m[2]+' kcal</p><small>'+(fitting.length?'Highest protein density among remaining meals that fits the remaining calorie guide.':'No remaining meal fits the current calorie guide; targets are estimates, not a reason to skip needed food.')+'</small><button class="btn secondary" data-open-food>OPEN MEAL</button>';
  root.querySelector('[data-open-food]')?.addEventListener('click',()=>actionFor('nutrition'));
 }
 function nyxLine(defs,rank,bonus){
  if(bonus)return 'Weekly gate cleared. Your consistency is becoming your strongest attribute.';
  const pending=defs.find(q=>!q.done);
  if(rank[0]==='S')return 'S-rank hunter. Protect recovery and keep your execution precise.';
  if(!pending)return 'All daily quests cleared. Recover well; tomorrow is another opportunity.';
  const lines={
   checkin:'A hunter who measures progress can adapt. Submit your status report.',
   move:'Movement builds capacity. Complete the planned session or record your walk.',
   food:'Fuel is part of the protocol. Complete the next planned meal when ready.',
   posture:'Reset your position. A few focused minutes count.'
  };
  return lines[pending.id]||'One deliberate action at a time.';
 }
 function actionFor(action){
  if(action==='posture'){showTab('daily');const p=$('posturePlan');const d=p?.querySelector('details');if(d)d.open=true;p?.scrollIntoView({behavior:'smooth',block:'start'});return}
  if(action==='workout'){if(typeof startTodayWorkout==='function')startTodayWorkout();return}
  showTab(action==='nutrition'?'nutrition':'daily');
  if(action==='nutrition'){
   const index=(new Date().getDay()+6)%7;
   const days=$('nutritionDays');
   const target=days?.querySelectorAll('.nutrition-day-accordion')[index];
   if(target)target.open=true;
  }
 }
 function recoveryInsight(){
  const root=$('v2Recovery');if(!root)return;const existing=root.querySelector('.arise-recovery-signal');
  const d=db.daily.find(x=>x.date===today())||{};
  const recent=db.daily.filter(x=>x.date<today()).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,14);
  const hr=recent.map(x=>Number(x.rhr)).filter(x=>Number.isFinite(x)&&x>0);
  const baseline=hr.length?hr.reduce((a,b)=>a+b,0)/hr.length:null;
  const flags=[];
  if(Number(d.sleep)>0&&Number(d.sleep)<6)flags.push('Sleep logged below 6 hours.');
  if(Number(d.energy)>0&&Number(d.energy)<=2)flags.push('Energy is low today.');
  if(Number(d.hip)>=4)flags.push('Hip discomfort is elevated; avoid aggravating movements.');
  if(Number(d.rhr)>0&&baseline!==null&&Number(d.rhr)>baseline+8)flags.push('Resting heart rate is more than 8 bpm above your recent logged baseline.');
  const panel=existing||document.createElement('div');panel.className='arise-recovery-signal';
  const status=flags.length>=2?'RECOVERY PRIORITY':flags.length===1?'USE CAUTION':'NO FLAGGED INPUTS';
  panel.innerHTML='<div class="arise-kicker">ADAPTIVE RECOVERY CHECK · '+status+'</div><p>'+(flags.length?flags.map(safe).join(' '):'No recovery flags detected in the values logged today. Missing data is not assumed to be normal.')+'</p><small>'+(flags.length>=2?'Consider a lighter session or recovery day; do not push through symptoms.':flags.length===1?'Keep effort conservative and reassess how you feel during warm-up.':'Use symptoms, technique and clinician guidance alongside this check.')+' This is a training prompt, not medical advice or clearance to exercise.</small>';
  if(!existing)root.appendChild(panel);
 }
 function render(){
  const root=$('ariseQuests'),f=dayFacts(),defs=questDefs(f);
  const earned=awardCompleted(f,defs),bonus=weeklyBonus(),achievements=checkAchievements(),s=state(),rank=rankForXP(s.xp),next=nextRank(s.xp),completedWeek=completedWeekReview();
  const within=next?((s.xp-rank[1])/(next[1]-rank[1]))*100:100;
  const claim=s.claimed[f.date]||{},foodBits=Number(claim.food)||0;let mealXp=0;for(let i=0;i<4;i++)if(foodBits&(1<<i))mealXp+=8;const dailyXp=(claim.checkin?20:0)+(claim.move?35:0)+(claim.posture?15:0)+mealXp;
  const heroRank=document.querySelector('.rank-inner strong'),caption=document.querySelector('.rank-caption');
  if(heroRank)heroRank.textContent=rank[0];
  if(caption)caption.innerHTML=rank[0]==='S'?'SHADOW<br>MONARCH':rank[0]==='A'?'ELITE<br>HUNTER':rank[0]==='B'?'ADVANCED<br>HUNTER':rank[0]==='C'?'RISING<br>HUNTER':rank[0]==='D'?'AWAKENED<br>HUNTER':'FOUNDATION<br>INITIATION';
  const rankText=$('ariseRankLabel');if(rankText)rankText.textContent=rank[0]+' RANK';
  const xpText=$('ariseXP');if(xpText)xpText.textContent=s.xp.toLocaleString()+' XP';
  const streak=$('ariseStreak');if(streak)streak.textContent=streakCount(f.date,s.claimed)+'-DAY STREAK';
  const progress=$('ariseRankProgress');if(progress){progress.style.width=within+'%';const track=progress.parentElement;if(track){track.setAttribute('role','progressbar');track.setAttribute('aria-label','Progress to next hunter rank');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(Math.round(within)));track.setAttribute('aria-valuetext',next?(s.xp-rank[1])+' of '+(next[1]-rank[1])+' XP toward '+next[0]+' rank':'Maximum rank reached')}}
  const nextText=$('ariseNextRank');if(nextText)nextText.textContent=next?(next[1]-s.xp).toLocaleString()+' XP TO '+next[0]:'MAXIMUM RANK';
  const nyx=$('ariseNyxLine');if(nyx)nyx.textContent=nyxLine(defs,rank,bonus);
  if(root)root.innerHTML='<div class="arise-quest-head"><div><span class="arise-kicker">DAILY QUESTS</span><div class="arise-quest-count">'+defs.filter(q=>q.done).length+'/4 CLEARED</div></div><span class="arise-xp-pill">+'+dailyXp+' QUEST XP TODAY</span></div>'+defs.map(q=>'<div class="arise-quest '+(q.done?'is-done':q.partial?'is-partial':'')+'"><div class="arise-quest-mark">'+(q.done?'✓':q.partial?'◐':'◇')+'</div><div class="arise-quest-copy"><b>'+safe(q.title)+'</b><small>'+safe(q.detail)+'</small></div><span class="arise-quest-xp">+'+q.xp+' XP</span><button class="btn secondary arise-quest-action" data-action="'+q.action+'">'+q.actionLabel+'</button></div>').join('')+'<div class="arise-quest-foot">XP is awarded once per completed daily objective. Meal XP is earned once per meal block; editing a log cannot repeatedly farm points.</div>';
  root?.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>actionFor(b.dataset.action)));
  const statsRoot=$('ariseAttributes');if(statsRoot)statsRoot.innerHTML=stats().map(([name,value,desc])=>'<div class="arise-attribute"><div class="arise-attribute-top"><b>'+name+'</b><strong>'+value+'</strong></div><div class="arise-attribute-bar"><i style="width:'+value+'%"></i></div><small>'+safe(desc)+'</small></div>').join('');
  const achievementRoot=$('ariseAchievementList');if(achievementRoot)achievementRoot.innerHTML=achievements.all.map(a=>'<div class="arise-achievement '+(state().achievements.some(x=>x.id===a.id)?'unlocked':'')+'"><b>'+(state().achievements.some(x=>x.id===a.id)?'✦':'◇')+' '+safe(a.name)+'</b><small>'+safe(a.detail)+'</small></div>').join('');
  const week=$('ariseWeeklyGate');if(week){const review=completedWeek;week.innerHTML='<b>'+review.adherence+'% LAST COMPLETED WEEK</b><p>'+review.workouts+'/3 strength sessions · '+review.days+'/7 check-ins · '+review.meals+'/28 meals</p><small>'+(s.weeklyClaims[review.from]?'Weekly bonus claimed: +100 XP':'Reach 80% consistency to clear this week’s gate; reward is issued when the week closes.')+'</small>'}
  recoveryInsight();nutritionCoach();
  const notices=[];if(achievements.fresh.length)notices.push('Achievement unlocked · '+achievements.fresh.map(a=>a.name).join(', ')+' · +'+(achievements.fresh.length*50)+' XP');if(bonus)notices.push('Weekly gate cleared · +100 XP');else if(earned)notices.push('Quest complete · +'+earned+' XP');if(notices.length)toast(notices.join(' · '));
 }
 function addMealSwapGuides(){
  const hints=[
   {match:/chicken/i,name:'Chicken',options:'Turkey breast, drained canned tuna, or salmon. Keep the cooked portion close to the original protein portion.'},
   {match:/salmon/i,name:'Salmon',options:'Chicken breast or drained canned tuna. Add a small amount of olive oil or seeds if replacing salmon to retain some healthy fats.'},
   {match:/greek yogurt|yogurt/i,name:'Greek yogurt',options:'Plain 0% skyr or another high-protein plain yogurt. Check protein per serving.'},
   {match:/whey|protein powder/i,name:'Whey',options:'A ready-to-drink Fairlife protein shake or another low-added-sugar high-protein milk drink.'},
   {match:/spinach/i,name:'Spinach',options:'Baby kale, romaine, or mixed greens.'},
   {match:/black beans/i,name:'Black beans',options:'Chickpeas or lentils; rinse canned options to reduce sodium.'},
   {match:/oats/i,name:'Oats',options:'Whole-grain toast or a high-fibre wrap; check fibre and portion size.'},
   {match:/naan/i,name:'Naan',options:'Whole-wheat pita or a smaller whole-grain flatbread.'},
   {match:/tortilla|wrap/i,name:'Wrap',options:'Whole-wheat pita, high-fibre tortilla, or lettuce wrap.'},
   {match:/fries|potato/i,name:'Potatoes',options:'Air-fried potato wedges or frozen oven fries with a lower-sodium label.'},
   {match:/rice/i,name:'Rice',options:'Microwave brown rice or quinoa; compare serving size and sodium.'}
  ];
  document.querySelectorAll('.meal-block').forEach(card=>{
   if(card.querySelector('.arise-swap-guide'))return;
   const text=card.textContent||'',matches=hints.filter(h=>h.match.test(text)).slice(0,3);
   if(!matches.length)return;
   const d=document.createElement('details');d.className='recipe-details arise-swap-guide';
   const summary=document.createElement('summary');summary.textContent='Ingredient swaps';
   const body=document.createElement('div');body.className='recipe-content';
   body.innerHTML=matches.map(h=>'<p><b>'+safe(h.name)+':</b> '+safe(h.options)+'</p>').join('')+'<small class="arise-swap-note">Convenience ideas only. Original meal macros do not automatically update; adjust portions using the product label.</small>';
   d.append(summary,body);
   const check=card.querySelector('.meal-check');if(check)card.insertBefore(d,check);else card.appendChild(d);
  });
 }
 function inject(){
  const overview=$('overview'),progress=$('progress');
  if(overview&&!$('ariseQuestPanel')){
   const card=document.createElement('section');card.id='ariseQuestPanel';card.className='arise-panel';
   card.innerHTML='<div class="arise-panel-head"><div><div class="arise-kicker">SYSTEM DIRECTIVE // 01</div><h3>Hunter progression</h3><p>Consistency earns experience. Recovery remains part of the mission.</p></div><div class="arise-rank-badge"><b id="ariseRankLabel">E RANK</b><small id="ariseXP">0 XP</small></div></div><div class="arise-xp-track"><i id="ariseRankProgress"></i></div><div class="arise-xp-next" id="ariseNextRank"></div><div class="arise-streak" id="ariseStreak">0-DAY STREAK</div><div class="arise-nyx"><span class="arise-nyx-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M5 7 18 15 24 12 30 15 43 7 40 27 34 38 24 44 14 38 8 27Z" fill="currentColor"/><path d="m14 25 7-3 3 4 3-4 7 3-5 8H19Z" fill="#0a1726"/><path d="m18 18 4 2-4 2m12-4-4 2 4 2" fill="none" stroke="#0a1726" stroke-width="1.8" stroke-linecap="round"/></svg></span><div><b>NYX · SHADOW COMPANION</b><p id="ariseNyxLine">Your next action awaits.</p></div></div><div id="ariseQuests" aria-live="polite"></div>';
   const command=overview.querySelector('.today-command');if(command)command.appendChild(card);
  }
  const mealList=$('todayMealQuickList');if(mealList&&!$('ariseNextMeal')){const n=document.createElement('div');n.id='ariseNextMeal';n.className='arise-nextmeal';mealList.insertAdjacentElement('afterend',n)}
  if(progress&&!$('ariseProgressPanel')){
   const card=document.createElement('section');card.id='ariseProgressPanel';card.className='card span12 arise-panel arise-progress-panel';
   card.innerHTML='<div class="arise-panel-head"><div><div class="arise-kicker">HUNTER PROFILE</div><h3>Attributes & weekly gate</h3><p>Attributes are activity-derived indicators, not physiological measurements.</p></div></div><div id="ariseAttributes" class="arise-attributes"></div><div id="ariseWeeklyGate" class="arise-weekly-gate"></div><div class="arise-achievements"><div class="arise-kicker">ACHIEVEMENTS</div><div id="ariseAchievementList"></div></div>';
   progress.querySelector('.grid')?.appendChild(card);
  }
 }
 function prefillLastSession(){
  const type=$('workoutType')?.value,date=$('workoutDate')?.value||today();
  if(!type||!['Upper A','Upper B','Upper C'].includes(type)||typeof v2PreviousWorkout!=='function')return;
  const previous=v2PreviousWorkout(type,date);if(!previous)return;
  const exercises=previous.exercises||[];
  exercises.forEach((exercise,i)=>{
   const sets=exercise.sets||[];
   sets.forEach((set,j)=>{
    if(j>1)return;
    const weight=$('exerciseList')?.querySelector('[data-ex="'+i+'"][data-set="'+(j+1)+'"]');
    const reps=$('exerciseList')?.querySelector('[data-reps="'+i+'"][data-rep-set="'+(j+1)+'"]');
    if(weight&&set&&typeof set==='object')weight.value=set.weight??'';
    if(reps&&set&&typeof set==='object')reps.value=set.reps??'';
    const rir=$('exerciseList')?.querySelector('[data-rir="'+i+'"][data-rir-set="'+(j+1)+'"]');if(rir&&set&&typeof set==='object')rir.value=set.rir??'';
   });
  });
  const root=$('v2Progression');
  if(root&&!root.dataset.arisePrefill){
   const note=document.createElement('p');note.className='v2-muted arise-adaptive-note';
   note.textContent='Adaptive load suggestion: previous-session weights and reps are prefilled. Repeat the load and add a rep where controlled. Increase by the smallest available increment only when every set reaches the top of its rep range with good technique and about 2–3 reps in reserve. You can edit every field.';
   root.appendChild(note);root.dataset.arisePrefill='1';
  }
 }
 function adaptSchedule(){
  const original=window.startTodayWorkout;
  if(typeof original!=='function'||original._ariseWrapped)return;
  const wrapped=function(){
   const day=(new Date().getDay()+6)%7,date=today(),week=mondayOf(date);
   const completed=db.workouts.filter(w=>w.date>=week&&w.date<=date&&['Upper A','Upper B','Upper C'].includes(w.type));
   const existing=db.workouts.find(w=>w.date===date);
   if(existing&&typeof v2LoadWorkout==='function'){v2LoadWorkout(db.workouts.indexOf(existing));return}
   const lastStrength=db.workouts.filter(w=>w.date<date&&['Upper A','Upper B','Upper C'].includes(w.type)).sort((a,b)=>b.date.localeCompare(a.date))[0];
   const daysSince=lastStrength?Math.floor((new Date(date+'T12:00:00')-new Date(lastStrength.date+'T12:00:00'))/86400000):99;
   let chosen=existing?.type;
   if(!chosen){
    const missing=['Upper A','Upper B','Upper C'].filter(t=>!completed.some(w=>w.type===t));
    const strengthDay=[0,2,4].includes(day)||([5,6].includes(day)&&missing.length>0);
    if(strengthDay&&missing.length&&daysSince>=2)chosen=missing[0];
    else chosen=[1,3].includes(day)?'Easy conditioning':'Other / recovery';
   }
   $('workoutType').value=chosen;$('workoutDate').value=date;loadTemplate();showTab('workout');window.scrollTo({top:0,behavior:'smooth'});
  };
  wrapped._ariseWrapped=true;window.startTodayWorkout=wrapped;
 }
 function install(){
  inject();addMealSwapGuides();
  const originalNutrition=window.renderNutrition;
  if(typeof originalNutrition==='function'&&!originalNutrition._ariseWrapped){const wrapped=function(){const result=originalNutrition.apply(this,arguments);addMealSwapGuides();return result};wrapped._ariseWrapped=true;window.renderNutrition=wrapped}
  const originalLoad=window.loadTemplate;
  if(typeof originalLoad==='function'&&!originalLoad._ariseWrapped){
   const wrapped=function(){const result=originalLoad.apply(this,arguments);prefillLastSession();return result};
   wrapped._ariseWrapped=true;window.loadTemplate=wrapped;
  }
  adaptSchedule();
  const originalRender=window.render;
  if(typeof originalRender==='function'&&!originalRender._ariseWrapped){
   const wrapped=function(){const result=originalRender.apply(this,arguments);render();return result};
   wrapped._ariseWrapped=true;window.render=wrapped;
  }
  render();
 }
 const style=document.createElement('style');
 style.textContent=`
 @media(prefers-reduced-motion:reduce){.arise-xp-track i{transition:none}}.arise-panel{margin:14px 0;padding:17px;border:1px solid #315071;background:radial-gradient(ellipse at 100% 0%,#24507844,transparent 52%),linear-gradient(145deg,#12243a,#0b1726);border-radius:16px;box-shadow:0 14px 34px #0003}
 .arise-panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}.arise-panel h3{margin:4px 0;font-size:19px;letter-spacing:-.4px}.arise-panel-head p{margin:3px 0;color:#a7b9cf;font-size:12px}.arise-kicker{font-size:9px;letter-spacing:.16em;font-weight:850;color:#83baff}.arise-rank-badge{border:1px solid #52769a;background:#0b1929;padding:9px 12px;border-radius:10px;text-align:right;white-space:nowrap}.arise-rank-badge b,.arise-rank-badge small{display:block}.arise-rank-badge b{font-size:11px;color:#a9d4ff}.arise-rank-badge small{font-size:10px;color:#9eafc4;margin-top:3px}.arise-xp-track{height:7px;border-radius:99px;background:#263b54;overflow:hidden;margin-top:14px}.arise-xp-track i{display:block;height:100%;width:0;background:linear-gradient(90deg,#579bff,#62ddb0);transition:width .25s}.arise-xp-next{text-align:right;font-size:10px;color:#9fb4ce;margin-top:5px}.arise-streak{text-align:right;font-size:9px;letter-spacing:.13em;color:#70ddb5;margin-top:3px;font-weight:800}.arise-nyx{display:flex;align-items:center;gap:10px;padding:11px;margin:13px 0;background:#0a1726;border:1px solid #29435f;border-radius:11px}.arise-nyx-icon{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;border-radius:50%;background:linear-gradient(145deg,#65baff,#254c7b);color:#061425;font-weight:900}.arise-nyx-icon svg{width:25px;height:25px;display:block}.arise-nyx b{font-size:10px;letter-spacing:.1em;color:#a9d4ff}.arise-nyx p{margin:2px 0 0;color:#c4d1e1;font-size:12px;line-height:1.45}.arise-quest-head{display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px}.arise-quest-count{font-size:15px;font-weight:850}.arise-xp-pill{font-size:10px;color:#72e2b8;border:1px solid #35795f;padding:5px 8px;border-radius:99px}.arise-quest{display:flex;align-items:center;gap:9px;padding:10px 0;border-top:1px solid #ffffff12}.arise-quest-mark{width:23px;height:23px;display:grid;place-items:center;border:1px solid #47617e;border-radius:7px;color:#9fc8ff;flex:0 0 23px}.arise-quest.is-done .arise-quest-mark{background:#123a30;border-color:#39866a;color:#76e3b8}.arise-quest-copy{min-width:0;flex:1}.arise-quest-copy b,.arise-quest-copy small{display:block}.arise-quest-copy b{font-size:12px}.arise-quest-copy small{font-size:10px;color:#9eafc4;line-height:1.35;margin-top:2px}.arise-quest-xp{font-size:10px;color:#a8c8ef;white-space:nowrap}.arise-quest-action{padding:6px 8px;min-height:31px;font-size:9px}.arise-quest-foot{margin-top:9px;color:#8195ae;font-size:10px;line-height:1.45}.arise-attributes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}.arise-attribute{background:#0b1726;border:1px solid #263e59;border-radius:11px;padding:11px}.arise-attribute-top{display:flex;justify-content:space-between;font-size:11px}.arise-attribute-top b{letter-spacing:.1em;color:#a9cfff}.arise-attribute-top strong{font-size:17px}.arise-attribute-bar{height:5px;background:#263b54;border-radius:99px;overflow:hidden;margin:8px 0 5px}.arise-attribute-bar i{display:block;height:100%;background:linear-gradient(90deg,#579bff,#62ddb0)}.arise-attribute small{font-size:9px;color:#91a5bd}.arise-weekly-gate{margin-top:12px;padding:12px;background:#0a1726;border:1px solid #315071;border-radius:11px}.arise-weekly-gate b{font-size:12px;color:#a9d4ff}.arise-weekly-gate p{margin:4px 0;font-size:11px;color:#bdcadb}.arise-weekly-gate small{font-size:10px;color:#8fa5bf}.arise-adaptive-note{border-left:2px solid #66b9ff;padding-left:9px}.arise-progress-panel{margin-top:14px}.arise-swap-note{display:block;margin-top:6px;color:#8fa5bf;font-size:10px;line-height:1.4}.arise-nextmeal{margin-top:9px;padding:10px 11px;background:#0b1726;border:1px solid #2d4b69;border-radius:10px}.arise-nextmeal-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.arise-nextmeal b{font-size:10px;letter-spacing:.12em;color:#a9d4ff}.arise-nextmeal p{margin:4px 0;color:#d7e3f2;font-size:12px}.arise-nextmeal small{display:block;color:#91a5bd;font-size:10px;line-height:1.4}.arise-nextmeal button{margin-top:8px;min-height:30px;padding:5px 9px;font-size:9px}.arise-achievements{margin-top:15px}.arise-achievement{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid #ffffff12;color:#71849b}.arise-achievement b{font-size:11px}.arise-achievement small{font-size:10px;text-align:right}.arise-achievement.unlocked{color:#a9d4ff}.arise-recovery-signal{margin-top:11px;padding:10px 12px;border:1px solid #3c5877;border-left:3px solid #79b7ff;border-radius:9px;background:#0b1929}.arise-recovery-signal p{margin:5px 0;color:#d4deeb;font-size:12px}.arise-recovery-signal small{color:#91a5bd;font-size:10px;line-height:1.45;display:block}
 @media(max-width:520px){.arise-panel{padding:13px}.arise-quest{gap:6px}.arise-quest-copy b{font-size:11px}.arise-quest-xp{font-size:9px}.arise-quest-action{padding:5px 6px;font-size:8px}.arise-attributes{gap:7px}.arise-attribute{padding:9px}}
 `;
 document.head.appendChild(style);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
 window.FitnessOSArise={rankForXP,questDefs,weekStart,streakCount,completedWeekReview,mealCompletionBits,awardCompleted,render};
})();