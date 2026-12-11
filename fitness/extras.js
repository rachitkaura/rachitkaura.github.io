/* =====================================================================
   FITNESS OS · extras
   - Off-plan food logging: barcode scan (Open Food Facts), search,
     manual entry and recent foods. Macros flow into the day's totals.
   - Progress photos: stored only on this device (IndexedDB), compressed,
     front/side, with a before/after compare slider.
   ===================================================================== */
(function(){
 'use strict';
 const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const N=v=>{if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)?n:null};
 const r1=v=>Math.round(v*10)/10;
 const App=()=>window.FitnessOSApp||{};
 const toastSafe=m=>{try{if(typeof toast==='function')toast(m)}catch(e){}};
 const ls={get(k,f){try{const v=localStorage.getItem(k);return v==null?f:JSON.parse(v)}catch(e){return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
 const dayIdx=s=>(new Date(s+'T12:00:00').getDay()+6)%7;

 /* ------------------------------------------------------------------
    Off-plan foods
    ------------------------------------------------------------------ */
 const FOOD_KEY='fitnessOS_extra_foods_v1';   // synced and backed up
 const RECENT_KEY='fitnessOS_recent_foods_v1';
 function foodsFor(date){const all=ls.get(FOOD_KEY,{});return Array.isArray(all[date])?all[date]:[]}
 function extraTotals(date){
  return foodsFor(date).reduce((t,f)=>{const s=N(f.servings)||1;t.k+=(N(f.kcal)||0)*s;t.p+=(N(f.protein)||0)*s;t.c+=(N(f.carbs)||0)*s;t.f+=(N(f.fat)||0)*s;t.n++;return t},{k:0,p:0,c:0,f:0,n:0});
 }
 // Planned meals + off-plan foods together make the day's logged macros.
 const baseSync=window.syncNutritionDay;
 if(typeof baseSync==='function'){
  window.syncNutritionDay=function(di,date,state){
   const planned=baseSync.apply(this,arguments)||{k:0,p:0,c:0,f:0};
   const ex=extraTotals(date);
   if(!ex.n)return planned;
   const ix=db.daily.findIndex(x=>x.date===date),rec=ix>=0?db.daily[ix]:{date};
   rec.calories=Math.round(planned.k+ex.k);rec.protein=Math.round(planned.p+ex.p);rec.carbs=Math.round(planned.c+ex.c);rec.fat=Math.round(planned.f+ex.f);rec.nutritionAuto=true;
   if(ix<0)db.daily.push(rec);
   db.daily.sort((a,b)=>a.date.localeCompare(b.date));persist();
   return {k:rec.calories,p:rec.protein,c:rec.carbs,f:rec.fat};
  };
 }
 function resync(date){
  try{const di=dayIdx(date);window.syncNutritionDay(di,date,getNutritionState());if(typeof renderNutrition==='function')renderNutrition()}catch(e){console.warn(e)}
  try{if(App().refresh)App().refresh()}catch(e){}
 }
 function addFood(date,item){
  const all=ls.get(FOOD_KEY,{}),list=Array.isArray(all[date])?all[date]:[];
  list.push({...item,id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:new Date().toISOString()});
  all[date]=list;
  // keep 120 days
  Object.keys(all).sort().slice(0,-120).forEach(k=>delete all[k]);
  ls.set(FOOD_KEY,all);
  const recent=ls.get(RECENT_KEY,[]).filter(x=>x.name!==item.name);recent.unshift({name:item.name,brand:item.brand||'',kcal:item.kcal,protein:item.protein,carbs:item.carbs,fat:item.fat,unit:item.unit||'serving',code:item.code||''});
  ls.set(RECENT_KEY,recent.slice(0,20));
  resync(date);
 }
 function removeFood(date,id){const all=ls.get(FOOD_KEY,{});all[date]=(all[date]||[]).filter(f=>f.id!==id);if(!all[date].length)delete all[date];ls.set(FOOD_KEY,all);resync(date)}

 async function lookupBarcode(code){
  const r=await fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(code)+'.json?fields=product_name,brands,serving_size,serving_quantity,nutriments',{cache:'no-store'});
  const j=await r.json();if(!j||j.status!==1||!j.product)throw Error('Product not found. Enter it manually.');
  return fromOFF(j.product,code);
 }
 function fromOFF(p,code){
  const n=p.nutriments||{},sq=N(p.serving_quantity);
  const per=(k)=>{const s=N(n[k+'_serving']);if(s!==null)return s;const h=N(n[k+'_100g']);return h!==null&&sq?h*sq/100:h};
  const useServing=N(n['energy-kcal_serving'])!==null||(sq&&N(n['energy-kcal_100g'])!==null);
  return {name:(p.product_name||'Food').slice(0,80),brand:(p.brands||'').split(',')[0].slice(0,40),code:code||'',unit:useServing?(p.serving_size||'serving'):'100 g',
   kcal:Math.round(per('energy-kcal')||0),protein:r1(per('proteins')||0),carbs:r1(per('carbohydrates')||0),fat:r1(per('fat')||0)};
 }
 async function searchFoods(q){
  const r=await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)+'&search_simple=1&action=process&json=1&page_size=12&fields=code,product_name,brands,serving_size,serving_quantity,nutriments&countries_tags_en=canada',{cache:'no-store'});
  const j=await r.json();return (j.products||[]).filter(p=>p.product_name).map(p=>fromOFF(p,p.code)).filter(f=>f.kcal>0);
 }

 let scanStream=null,scanTimer=0;
 function stopScan(){clearInterval(scanTimer);if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null}}
 async function startScan(onCode){
  const video=$('#scanVideo'),box=$('#scanBox'),msg=$('#scanMsg');
  if(!('BarcodeDetector' in window)){msg.textContent='Barcode scanning isn\'t supported here. Type the number under the barcode instead.';return}
  try{
   const det=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});
   scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
   video.srcObject=scanStream;await video.play();box.hidden=false;msg.textContent='Point the camera at the barcode.';
   scanTimer=setInterval(async()=>{try{const codes=await det.detect(video);if(codes.length){const c=codes[0].rawValue;stopScan();box.hidden=true;try{navigator.vibrate&&navigator.vibrate(40)}catch(e){}onCode(c)}}catch(e){}},350);
  }catch(e){msg.textContent='Camera unavailable ('+(e.message||e.name)+'). Type the barcode number instead.';stopScan()}
 }
 function openAddFood(date){
  date=date||today();
  const A=App();if(!A.openSheet)return;
  const recent=ls.get(RECENT_KEY,[]),list=foodsFor(date);
  A.openSheet('Add food','<div class="form-stack">'+
   '<div class="actions" style="margin-top:0"><button type="button" class="btn primary" id="fScan">'+(window.FitnessOSIcon||(()=>''))('scan')+'<span>Scan barcode</span></button><label class="btn secondary" for="fPhoto">'+(window.FitnessOSIcon||(()=>''))('camera')+'<span>Photo estimate</span></label><button type="button" class="btn secondary" id="fManualBtn">'+(window.FitnessOSIcon||(()=>''))('edit')+'<span>Manual</span></button></div>'+
   '<input id="fPhoto" type="file" accept="image/*" capture="environment" hidden>'+
   '<div id="fPhotoNote" hidden class="panel" style="padding:12px"><div class="field"><label for="fPhotoText">Anything Claude should know? (optional)</label><input id="fPhotoText" maxlength="200" placeholder="e.g. large portion, cooked in butter, ate half"></div><button type="button" class="btn primary" id="fPhotoSend" style="width:100%;margin-top:10px">Send for estimate</button><p class="note" style="font-size:12px;margin-top:8px">Claude checks for photos hourly from about 8 AM to 10 PM using your Claude plan. The photo is deleted from your server once it\'s estimated.</p></div>'+
   photoSection(date)+
   '<div id="scanBox" hidden style="position:relative;border-radius:16px;overflow:hidden;background:#000;aspect-ratio:4/3"><video id="scanVideo" playsinline muted style="width:100%;height:100%;object-fit:cover"></video><div style="position:absolute;inset:30% 12%;border:3px solid var(--accent);border-radius:12px;box-shadow:0 0 0 999px rgba(0,0,0,.35)"></div></div>'+
   '<p class="note" id="scanMsg" role="status"></p>'+
   '<div class="formgrid" style="grid-template-columns:minmax(0,1fr) auto"><div class="field"><label for="fCode">Barcode or search</label><input id="fCode" inputmode="search" placeholder="e.g. 0068100084245 or \'oikos 0%\'"></div><button type="button" class="btn secondary" id="fFind" style="align-self:end">Find</button></div>'+
   '<div id="fResults" class="plan-list"></div>'+
   '<div id="fForm" hidden class="panel" style="padding:14px"><div class="field"><label for="fName">Food</label><input id="fName" maxlength="80"></div><div class="formgrid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:10px"><div class="field"><label for="fK">kcal</label><input id="fK" type="number" inputmode="decimal"></div><div class="field"><label for="fP">Protein g</label><input id="fP" type="number" inputmode="decimal"></div><div class="field"><label for="fC">Carbs g</label><input id="fC" type="number" inputmode="decimal"></div><div class="field"><label for="fF">Fat g</label><input id="fF" type="number" inputmode="decimal"></div></div><div class="formgrid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);margin-top:10px"><div class="field"><label for="fS">Servings</label><input id="fS" type="number" inputmode="decimal" value="1" step="0.25" min="0.25"></div><div class="field"><label>Per</label><input id="fU" readonly></div></div><button type="button" class="btn primary" id="fAdd" style="width:100%;margin-top:12px">Add to today</button></div>'+
   (recent.length?'<span class="kicker">Recent</span><div class="plan-list">'+recent.slice(0,8).map((f,i)=>'<button type="button" class="plan-row tap" data-recent="'+i+'" style="text-align:left;color:var(--text);width:100%"><span class="mini" style="display:grid;place-items:center;">'+(window.FitnessOSIcon||(()=>''))('bowl')+'</span><span><b>'+esc(f.name)+'</b><small>'+esc(f.brand?f.brand+' · ':'')+f.kcal+' kcal · P '+f.protein+' g per '+esc(f.unit)+'</small></span><span class="load">+</span></button>').join('')+'</div>':'')+
   (list.length?'<span class="kicker">Logged today</span><div class="plan-list">'+list.map(f=>'<div class="plan-row"><span class="mini" style="display:grid;place-items:center;font-size:22px">✓</span><span><b>'+esc(f.name)+'</b><small>'+Math.round((N(f.kcal)||0)*(N(f.servings)||1))+' kcal · P '+r1((N(f.protein)||0)*(N(f.servings)||1))+' g'+((N(f.servings)||1)!==1?' · '+f.servings+'×':'')+'</small></span><button type="button" class="btn secondary" data-del-food="'+esc(f.id)+'" aria-label="Remove '+esc(f.name)+'" style="min-height:36px;padding:0 10px">✕</button></div>').join('')+'</div>':'')+
   '<p class="note" style="font-size:11.5px">Product data from Open Food Facts (community database). Check the label if numbers look off.</p></div>',stopScan);
  const show=f=>{$('#fForm').hidden=false;$('#fName').value=f.name+(f.brand?' ('+f.brand+')':'');$('#fK').value=f.kcal??'';$('#fP').value=f.protein??'';$('#fC').value=f.carbs??'';$('#fF').value=f.fat??'';$('#fU').value=f.unit||'serving';$('#fForm').dataset.code=f.code||'';$('#fForm').scrollIntoView({block:'nearest'})};
  const msg=m=>{$('#scanMsg').textContent=m};
  const byCode=async c=>{msg('Looking up '+c+'…');try{const f=await lookupBarcode(c);msg('');show(f)}catch(e){msg(e.message||'Lookup failed. Enter it manually.');show({name:'',code:c,unit:'serving'})}};
  $('#fScan').onclick=()=>startScan(byCode);
  $('#fManualBtn').onclick=()=>show({name:'',unit:'serving'});
  let photoFile=null;
  $('#fPhoto').onchange=e=>{photoFile=e.target.files[0];if(!photoFile)return;if(!coachOn()){toastSafe('Connect the daily Claude review in Coach first.');return}$('#fPhotoNote').hidden=false;$('#fPhotoText').focus()};
  $('#fPhotoSend').onclick=async()=>{if(!photoFile)return;$('#fPhotoSend').disabled=true;try{if(await sendMealPhoto(photoFile,$('#fPhotoText').value.trim())){App().closeSheet(true);openAddFood(date)}}catch(e){toastSafe('Could not send: '+(e.message||e))}finally{const b=$('#fPhotoSend');if(b)b.disabled=false}};
  $$('[data-pm-review]').forEach(b=>b.onclick=()=>{App().closeSheet(true);reviewEstimate(b.dataset.pmReview,date)});
  $$('[data-pm-dismiss]').forEach(b=>b.onclick=()=>{const l=ls.get(PM_KEY,[]).filter(x=>x.id!==b.dataset.pmDismiss);ls.set(PM_KEY,l);refreshBadge();App().closeSheet(true);openAddFood(date)});
  $('#fFind').onclick=async()=>{const q=$('#fCode').value.trim();if(!q)return;if(/^\d{8,14}$/.test(q))return byCode(q);msg('Searching…');
   try{const rs=await searchFoods(q);msg(rs.length?'':'No matches. Try other words or enter it manually.');
    $('#fResults').innerHTML=rs.map((f,i)=>'<button type="button" class="plan-row tap" data-res="'+i+'" style="text-align:left;color:var(--text);width:100%"><span class="mini" style="display:grid;place-items:center;">'+(window.FitnessOSIcon||(()=>''))('scan')+'</span><span><b>'+esc(f.name)+'</b><small>'+esc(f.brand?f.brand+' · ':'')+f.kcal+' kcal · P '+f.protein+' g per '+esc(f.unit)+'</small></span><span class="load">+</span></button>').join('');
    $$('[data-res]').forEach(b=>b.onclick=()=>show(rs[Number(b.dataset.res)]));
   }catch(e){msg('Search failed: '+(e.message||e))}};
  $('#fCode').addEventListener('keydown',e=>{if(e.key==='Enter')$('#fFind').click()});
  $$('[data-recent]').forEach(b=>b.onclick=()=>show(recent[Number(b.dataset.recent)]));
  $$('[data-del-food]').forEach(b=>b.onclick=()=>{removeFood(date,b.dataset.delFood);A.closeSheet(true);openAddFood(date)});
  $('#fAdd').onclick=()=>{
   const name=$('#fName').value.trim(),k=N($('#fK').value),p=N($('#fP').value)||0,c=N($('#fC').value)||0,f=N($('#fF').value)||0,s=N($('#fS').value)||1;
   if(!name||k===null||k<0||k>3000||p>300||c>500||f>300||s<=0||s>20){toastSafe('Check the name, calories and macros.');return}
   addFood(date,{name,kcal:k,protein:p,carbs:c,fat:f,servings:s,unit:$('#fU').value||'serving',code:$('#fForm').dataset.code||''});
   toastSafe('Added '+Math.round(k*s)+' kcal · '+r1(p*s)+' g protein.');A.closeSheet(true);openAddFood(date);
  };
 }

 /* ------------------------------------------------------------------
    Meal photo estimates (Claude Pro scheduled task, meal hours, hourly)
    ------------------------------------------------------------------ */
 const PM_KEY='fos_photo_meals_v1'; // device-only list with small thumbnails
 const coachUrl=()=>{try{return (localStorage.getItem('fitnessOS_sync_worker_url')||'').replace(/\/+$/,'')}catch(e){return ''}};
 const coachTok=()=>{try{return localStorage.getItem('fos_coach_app_token')||''}catch(e){return ''}};
 const coachOn=()=>/^https:\/\//.test(coachUrl())&&coachTok().length>=32;
 async function cfetch(path,opts={}){const r=await fetch(coachUrl()+path,{...opts,cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+coachTok()}});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||('HTTP '+r.status));return j}
 async function shrink(file,max,q){
  const url=URL.createObjectURL(file);
  try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
   const sc=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q);
  }finally{URL.revokeObjectURL(url)}
 }
 function nextRunText(){const d=new Date(),h=d.getHours(),m=d.getMinutes();if(h<7||(h===7&&m<52))return 'around 7:55 AM';if(h>21||(h===21&&m>=52))return 'tomorrow around 7:55 AM';const t=new Date(d);if(m>=52)t.setHours(h+1);t.setMinutes(55);return 'around '+t.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}
 async function sendMealPhoto(file,note){
  if(!coachOn()){toastSafe('Connect the daily Claude review in Coach first.');return false}
  const big=await shrink(file,768,0.72),thumb=await shrink(file,220,0.6);
  const id='meal-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),date=today();
  await cfetch('/coach/photo',{method:'PUT',body:JSON.stringify({id,date,note:note||'',imageBase64:big.split(',')[1]})});
  const list=ls.get(PM_KEY,[]);list.unshift({id,date,note:note||'',thumb,status:'waiting',sentAt:new Date().toISOString()});ls.set(PM_KEY,list.slice(0,20));
  toastSafe('Sent. Claude estimates it '+nextRunText()+'.');refreshBadge();return true;
 }
 let polling=false;
 async function pollEstimates(){
  if(!coachOn()||polling||!navigator.onLine)return;
  const list=ls.get(PM_KEY,[]);if(!list.some(x=>x.status==='waiting'))return;
  polling=true;
  try{
   const j=await cfetch('/coach/estimates'),ready=[];
   (j.photos||[]).forEach(ph=>{const x=list.find(l=>l.id===ph.id);if(x&&ph.result&&x.status==='waiting'){x.status='ready';x.result=ph.result;ready.push(ph.id)}});
   const known=new Set((j.photos||[]).map(p=>p.id));list.forEach(x=>{if(x.status==='waiting'&&!known.has(x.id)&&Date.now()-Date.parse(x.sentAt)>3*864e5)x.status='expired'});
   ls.set(PM_KEY,list);
   if(ready.length){await cfetch('/coach/estimates/ack',{method:'POST',body:JSON.stringify({ids:ready})});toastSafe(ready.length===1?'Your meal photo estimate is ready in Food → Add food.':ready.length+' meal estimates are ready.')}
  }catch(e){console.warn('Estimate check failed',e)}
  finally{polling=false;refreshBadge()}
 }
 function refreshBadge(){const b=$('#addFoodBtn');if(!b)return;const n=ls.get(PM_KEY,[]).filter(x=>x.status==='ready').length;const ic=window.FitnessOSIcon?window.FitnessOSIcon('plus'):'';b.innerHTML=ic+'<span>Add food</span>'+(n?'<b class="btn-badge">'+n+'</b>':'');b.setAttribute('aria-label',n?'Add food, '+n+' photo estimates ready':'Add food')}
 function photoSection(date){
  const list=ls.get(PM_KEY,[]).filter(x=>x.status!=='done'&&x.status!=='dismissed');
  if(!list.length)return '';
  return '<span class="kicker">Photo estimates</span><div class="plan-list">'+list.map(x=>{
   const r=x.result||{},t=r.total||{};
   return '<div class="plan-row" style="grid-template-columns:56px minmax(0,1fr) auto;align-items:start"><img src="'+x.thumb+'" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px"><span>'+
    (x.status==='ready'?'<b>'+esc((r.items||[]).map(i=>i.name).slice(0,3).join(', ')||'Meal')+'</b><small>'+Math.round(N(t.kcal)||0)+' kcal · P '+r1(N(t.protein)||0)+' · C '+r1(N(t.carbs)||0)+' · F '+r1(N(t.fat)||0)+(r.confidence?' · '+esc(r.confidence)+' confidence':'')+'</small>'+(r.note?'<small>'+esc(r.note)+'</small>':''):
     x.status==='expired'?'<b>Not estimated</b><small>The photo expired before a review ran.</small>':'<b>Waiting for Claude</b><small>'+esc(x.note||'No note')+' · estimate '+esc(nextRunText())+'</small>')+
    '</span><span style="display:grid;gap:6px">'+(x.status==='ready'?'<button type="button" class="btn primary" data-pm-review="'+esc(x.id)+'" style="min-height:36px;padding:0 10px">Review</button>':'')+'<button type="button" class="btn secondary" data-pm-dismiss="'+esc(x.id)+'" style="min-height:36px;padding:0 10px" aria-label="Dismiss">✕</button></span></div>'}).join('')+'</div>';
 }
 function reviewEstimate(id,date){
  const A=App(),list=ls.get(PM_KEY,[]),x=list.find(l=>l.id===id);if(!x||!x.result)return;
  const r=x.result,t=r.total||{};
  A.openSheet('Review estimate','<div class="form-stack"><img src="'+x.thumb+'" alt="Your meal" style="width:100%;max-height:220px;object-fit:cover;border-radius:16px">'+
   '<div class="plan-list">'+(r.items||[]).map(i=>'<div class="plan-row" style="grid-template-columns:minmax(0,1fr) auto"><span><b>'+esc(i.name)+'</b><small>'+esc(i.portion||'')+'</small></span><span class="load">'+Math.round(N(i.kcal)||0)+'<small>P '+r1(N(i.protein)||0)+' g</small></span></div>').join('')+'</div>'+
   (r.note?'<p class="note">'+esc(r.note)+'</p>':'')+
   '<div class="field"><label for="peName">Name</label><input id="peName" maxlength="80" value="'+esc(((r.items||[]).map(i=>i.name).slice(0,2).join(' + ')||'Meal'))+'"></div>'+
   '<div class="formgrid" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="field"><label for="peK">kcal</label><input id="peK" type="number" value="'+Math.round(N(t.kcal)||0)+'"></div><div class="field"><label for="peP">Protein</label><input id="peP" type="number" value="'+r1(N(t.protein)||0)+'"></div><div class="field"><label for="peC">Carbs</label><input id="peC" type="number" value="'+r1(N(t.carbs)||0)+'"></div><div class="field"><label for="peF">Fat</label><input id="peF" type="number" value="'+r1(N(t.fat)||0)+'"></div></div>'+
   '<p class="note" style="font-size:12px">Photo estimates are often 20–30% off, mostly from oils, sauces and hidden portions. Adjust anything that looks wrong.</p>'+
   '<button type="button" class="btn primary" id="peAdd">Add to '+(x.date===today()?'today':esc(x.date))+'</button></div>');
  $('#peAdd').onclick=()=>{const k=N($('#peK').value);if(k===null||k<0||k>4000){toastSafe('Check the calories.');return}
   addFood(x.date,{name:$('#peName').value.trim()||'Photo meal',kcal:k,protein:N($('#peP').value)||0,carbs:N($('#peC').value)||0,fat:N($('#peF').value)||0,servings:1,unit:'photo estimate'});
   const l2=ls.get(PM_KEY,[]);const y=l2.find(l=>l.id===id);if(y){y.status='done';delete y.thumb}ls.set(PM_KEY,l2.filter(l=>l.status!=='done'));refreshBadge();toastSafe('Added.');A.closeSheet()};
 }

 /* ------------------------------------------------------------------
    Progress photos (this device only)
    ------------------------------------------------------------------ */
 const DB_NAME='fitness-os-photos',STORE='photos';
 function idb(){return new Promise((res,rej)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
 async function tx(mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction(STORE,mode),s=t.objectStore(STORE);const out=fn(s);t.oncomplete=()=>res(out&&out.result!==undefined?out.result:out);t.onerror=()=>rej(t.error)})}
 const allPhotos=async()=>{const d=await idb();return new Promise((res,rej)=>{const r=d.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>res(r.result.sort((a,b)=>(b.date+b.pose).localeCompare(a.date+a.pose)));r.onerror=()=>rej(r.error)})};
 async function compress(file){
  const url=URL.createObjectURL(file);
  try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
   const max=1280,sc=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);
   return await new Promise(res=>c.toBlob(res,'image/jpeg',0.82));
  }finally{URL.revokeObjectURL(url)}
 }
 const urls=[];function objUrl(b){const u=URL.createObjectURL(b);urls.push(u);return u}
 function freeUrls(){while(urls.length)URL.revokeObjectURL(urls.pop())}
 async function openPhotos(){
  const A=App();if(!A.openSheet)return;
  let photos=[];try{photos=await allPhotos()}catch(e){toastSafe('Photos are unavailable in this browser.');return}
  freeUrls();
  const dates=[...new Set(photos.map(p=>p.date))];
  const last=photos[0];
  A.openSheet('Progress photos','<div class="form-stack">'+
   '<p class="note">Photos stay on this device only. They are not uploaded, synced or included in backups. Same spot, same light, once a month works best.</p>'+
   '<div class="actions" style="margin-top:0"><label class="btn primary" for="phFront">'+(window.FitnessOSIcon||(()=>''))('camera')+'<span>Front</span></label><label class="btn secondary" for="phSide">'+(window.FitnessOSIcon||(()=>''))('camera')+'<span>Side</span></label></div>'+
   '<input id="phFront" type="file" accept="image/*" capture="environment" hidden><input id="phSide" type="file" accept="image/*" capture="environment" hidden>'+
   (last?'<p class="note">Last photo: '+esc(new Date(last.date+'T12:00:00').toLocaleDateString(undefined,{month:'long',day:'numeric'}))+'</p>':'')+
   (dates.length>=2?'<span class="kicker">Compare</span><div class="formgrid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><select id="cmpA" aria-label="Before date">'+dates.map((d,i)=>'<option'+(i===dates.length-1?' selected':'')+'>'+d+'</option>').join('')+'</select><select id="cmpB" aria-label="After date">'+dates.map((d,i)=>'<option'+(i===0?' selected':'')+'>'+d+'</option>').join('')+'</select><select id="cmpPose" aria-label="Pose"><option value="front">Front</option><option value="side">Side</option></select></div><div id="cmpBox" style="position:relative;border-radius:16px;overflow:hidden;background:var(--inset);aspect-ratio:3/4"></div><input id="cmpSlider" type="range" min="0" max="100" value="50" aria-label="Before and after slider" style="min-height:44px;padding:0!important;accent-color:#b9f26e">':'')+
   (photos.length?'<span class="kicker">All photos</span><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">'+photos.map(p=>'<figure style="margin:0;position:relative"><img src="'+objUrl(p.blob)+'" alt="'+esc(p.pose+' photo '+p.date)+'" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px;display:block"><figcaption style="font-size:11px;color:var(--muted);margin-top:4px">'+esc(p.date)+' · '+esc(p.pose)+' <button type="button" data-del-photo="'+esc(p.id)+'" aria-label="Delete photo" style="border:0;background:none;color:var(--red);font-size:12px;cursor:pointer">delete</button></figcaption></figure>').join('')+'</div>':'<div class="empty">No photos yet.</div>')+
   '</div>',freeUrls);
  const save=async(file,pose)=>{if(!file)return;try{const blob=await compress(file),date=today();await tx('readwrite',s=>s.put({id:date+'_'+pose,date,pose,blob,savedAt:new Date().toISOString()}));try{localStorage.setItem('fitnessOS_last_photo',date)}catch(e){}toastSafe(pose==='front'?'Front photo saved.':'Side photo saved.');A.closeSheet(true);openPhotos()}catch(e){toastSafe('Could not save the photo.')}};
  $('#phFront').onchange=e=>save(e.target.files[0],'front');
  $('#phSide').onchange=e=>save(e.target.files[0],'side');
  $$('[data-del-photo]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this photo from this device?'))return;await tx('readwrite',s=>s.delete(b.dataset.delPhoto));A.closeSheet(true);openPhotos()});
  if($('#cmpBox')){
   const draw=()=>{const a=photos.find(p=>p.date===$('#cmpA').value&&p.pose===$('#cmpPose').value),b=photos.find(p=>p.date===$('#cmpB').value&&p.pose===$('#cmpPose').value);
    const v=$('#cmpSlider').value;
    $('#cmpBox').innerHTML=(a&&b)?'<img src="'+objUrl(b.blob)+'" alt="After" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><img id="cmpTop" src="'+objUrl(a.blob)+'" alt="Before" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;clip-path:inset(0 '+(100-v)+'% 0 0)"><div id="cmpLine" style="position:absolute;top:0;bottom:0;left:'+v+'%;width:2px;background:var(--accent)"></div><span style="position:absolute;left:8px;top:8px" class="badge">Before</span><span style="position:absolute;right:8px;top:8px" class="badge">After</span>':'<div class="chart-empty">No '+esc($('#cmpPose').value)+' photo on one of those dates.</div>'};
   ['#cmpA','#cmpB','#cmpPose'].forEach(s=>$(s).onchange=draw);
   $('#cmpSlider').oninput=()=>{const v=$('#cmpSlider').value,t=$('#cmpTop'),l=$('#cmpLine');if(t)t.style.clipPath='inset(0 '+(100-v)+'% 0 0)';if(l)l.style.left=v+'%'};
   draw();
  }
 }

 /* ------------------------------------------------------------------
    Wiring: Food and Trends buttons; Today and Food totals include extras
    ------------------------------------------------------------------ */
 function addButtons(){
  const fl=$('#food .food-links');
  if(fl&&!$('#addFoodBtn')){const b=document.createElement('button');b.type='button';b.className='btn primary';b.id='addFoodBtn';fl.prepend(b);refreshBadge();fl.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';b.onclick=()=>openAddFood(today())}
  const g=$('#groceryBtn'),w=$('#weekBtn'),I=window.FitnessOSIcon||(()=>'');if(g)g.innerHTML=I('cart')+'<span>Groceries</span>';if(w)w.innerHTML=I('calendar')+'<span>Week</span>';
  const tm=$('#trends .trend-more');
  if(false&&tm&&!$('#photosBtn')){const b=document.createElement('button');b.type='button';b.className='btn secondary';b.id='photosBtn';b.textContent='📸 Photos';tm.insertBefore(b,$('#historyBtn'));tm.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';b.onclick=openPhotos;const h=$('#historyBtn');if(h)h.textContent='History'}
 }
 window.FitnessOSExtras={pollEstimates,reviewEstimate,extraTotals,foodsFor,addFood,removeFood,openAddFood,openPhotos,fromOFF};
 function init(){addButtons();refreshBadge();pollEstimates();setInterval(()=>{if(!document.hidden)pollEstimates()},5*60*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollEstimates()})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,60),{once:true});else setTimeout(init,60);
})();
