// Browser regression suite for Fitness OS. Walks every screen, sheet and logging flow
// on a realistic 4-month dataset and checks data integrity, persistence and errors.
// Usage: node .github/scripts/test-fitness-e2e.cjs [baseUrl]   (default http://localhost:8766/fitness/)
// Needs Playwright with Chromium (NODE_PATH pointing at a global install is fine).
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const BASE = process.argv[2] || process.env.FITNESS_URL || "http://localhost:8766/fitness/";

const results = [];
async function step(name, fn) {
  try { await fn(); results.push(["PASS", name]); console.log("PASS " + name); }
  catch (e) { results.push(["FAIL", name, e.message]); console.log("FAIL " + name + "\n  " + String(e.message).split("\n").slice(0, 4).join("\n  ")); }
}

function seed() {
  const f = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const daily = [], workouts = [], types = ["Upper A", "Upper B", "Upper C"];
  for (let i = 120; i >= 1; i--) daily.push({ date: f(i), weight: +(240 - (120 - i) * 0.09).toFixed(1), sleep: 7 + (i % 3) * 0.2, rhr: 60, steps: 7000 + (i % 5) * 300, energy: 4, hip: 2 });
  for (let i = 120; i >= 2; i -= 2) workouts.push({ date: f(i), type: types[(i / 2 | 0) % 3], exercises: ["Seated chest press", "Chest-supported row", "Neutral-grip lat pulldown", "Seated lateral raise", "Cable triceps extension", "Leg press machine"].map((n, k) => ({ name: n, sets: [{ weight: 40 + k * 5, reps: 11, rir: 2 }, { weight: 40 + k * 5, reps: 10, rir: 2 }] })) });
  return { profile: { startWeight: 240, startWaist: 43, target: 180, calories: 2300, protein: 180, onboarded: true }, daily, workouts };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|favicon|net::ERR/.test(m.text())) errors.push("console: " + m.text()); });
  page.on("dialog", d => d.accept());
  const data = seed();
  await page.addInitScript(d => { if (!sessionStorage.getItem("e2e-seeded")) { localStorage.clear(); localStorage.setItem("fitnessOS_v1", JSON.stringify(d)); sessionStorage.setItem("e2e-seeded", "1"); } }, data);
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("fitnessOS_v1")));
  const inMemory = () => page.evaluate(() => JSON.parse(JSON.stringify(db)));
  const sheetTitle = () => page.$eval("#sheetTitle", e => e.textContent).catch(() => "");
  const closeSheet = async () => { await page.evaluate(() => FitnessOSApp.closeSheet(true)); await page.waitForTimeout(150); };

  await step("loads with seeded data and no errors", async () => {
    const d = await inMemory();
    assert.equal(d.daily.length, 120); assert.equal(d.workouts.length, 60);
    assert.ok(await page.isVisible("#home"), "Today screen visible");
    assert.deepEqual(errors, []);
  });

  for (const s of ["home", "train", "food", "trends", "coachhub"]) {
    await step("screen renders: " + s, async () => {
      await page.evaluate(s => FitnessOSApp.show(s), s); await page.waitForTimeout(250);
      assert.equal(await page.$eval("#app", e => e.dataset.screen), s);
      const text = await page.$eval("#" + s, e => e.innerText.trim().length);
      assert.ok(text > 20, s + " has content");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, "no horizontal overflow");
    });
  }

  await step("quick check-in saves weight and sleep, persists, updates Today", async () => {
    await page.evaluate(() => FitnessOSApp.show("home"));
    await page.click("#quickAdd"); await page.waitForTimeout(250);
    await page.fill("#quickWeight", "228.4"); await page.fill("#quickSleep", "7.25");
    await page.click("#sheetBody button.btn.primary"); await page.waitForTimeout(400);
    const today = await page.evaluate(() => today());
    const rec = (await stored()).daily.find(x => x.date === today);
    assert.ok(rec, "today's record stored"); assert.equal(Number(rec.weight), 228.4); assert.equal(Number(rec.sleep), 7.25);
    await page.evaluate(() => FitnessOSApp.closeSheet && FitnessOSApp.closeSheet(true));
    await page.evaluate(() => FitnessOSApp.show("home")); await page.waitForTimeout(250);
    assert.match(await page.$eval("#home", e => e.innerText), /Check-in[\s\S]*Done/);
  });

  await step("hidden classic screens catch up after a save (idle render)", async () => {
    await page.waitForTimeout(1800);
    assert.match(await page.$eval("#currentWeight", e => e.textContent), /228\.4/);
  });

  await step("full check-in sheet shows current data", async () => {
    await page.evaluate(() => FitnessOSApp.openMore()); await page.waitForTimeout(200);
    await page.click('[data-more="checkin"]'); await page.waitForTimeout(300);
    assert.match(await sheetTitle(), /check-in/i);
    assert.ok(await page.$("#sheetBody #daily"), "legacy daily form moved into sheet");
    await closeSheet();
    assert.ok(await page.$("#daily.hidden"), "returned to its place and hidden");
  });

  await step("strength session: log sets with RIR, finish, saved with PR summary", async () => {
    await page.evaluate(() => FitnessOSApp.show("train")); await page.waitForTimeout(250);
    const strength = await page.$('[data-view-day]:not([data-type*="conditioning" i])');
    if (strength) { await strength.click(); await page.waitForTimeout(300); }
    const cards = await page.$$("#pager .ex-card[data-ex]:not([data-ex='notes'])");
    assert.ok(cards.length === 6, "Monday upper session by default: " + cards.length);
    const first = cards[0];
    const w = await first.$$(".stepper[data-kind='w'] input"), r = await first.$$(".stepper[data-kind='r'] input");
    for (let j = 0; j < w.length; j++) { await w[j].fill("80"); await r[j].fill("12"); }
    for (const b of await first.$$(".rir button[data-rir='2']")) await b.click();
    for (const b of await first.$$(".set-done")) await b.click();
    await page.click("#finishBtn"); await page.waitForTimeout(600);
    const body = await page.$eval("#sheetBody", e => e.innerText).catch(() => "");
    assert.match(body, /personal best/i, "PR shown for 80 lb × 12");
    await closeSheet();
    const date = await page.evaluate(() => today());
    const wk = (await stored()).workouts.filter(x => x.date === date);
    assert.equal(wk.length, 1, "one workout saved for today");
    const ex = wk[0].exercises.find(e => (e.sets || []).some(s => Number(s.weight) === 80));
    assert.ok(ex, "logged sets stored"); assert.equal(Number(ex.sets[0].rir), 2);
  });

  await step("meal tick and undo update totals and storage", async () => {
    await page.evaluate(() => FitnessOSApp.show("food")); await page.waitForTimeout(250);
    const before = await page.evaluate(() => FitnessOSApp.todayFacts().protein);
    await page.click('[data-eat="0"]'); await page.waitForTimeout(400);
    const after = await page.evaluate(() => FitnessOSApp.todayFacts().protein);
    assert.ok(after > before, "protein increased");
    assert.ok(Object.values(JSON.parse(await localStorage_get_nut())).some(v => v === true), "nutrition state stored");
    await page.click('[data-eat="0"]'); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => FitnessOSApp.todayFacts().protein), before, "undo restores");
  });
  function localStorage_get_nut() { return page.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/nutrition/i.test(k) && /^fitnessOS_/.test(k)) return localStorage.getItem(k); } return "{}"; }); }

  await step("recipe, swap and protein booster sheets", async () => {
    await page.click('[data-recipe="1"]'); await page.waitForTimeout(250);
    assert.ok((await page.$eval("#sheetBody", e => e.innerText)).length > 40, "recipe content"); await closeSheet();
    await page.click('[data-swap-open="1"]'); await page.waitForTimeout(250);
    assert.ok(await page.isVisible("#sheet"), "swap sheet open"); await closeSheet();
    const p0 = await page.evaluate(() => FitnessOSApp.todayFacts().protein);
    await page.click("#paceBtn"); await page.waitForTimeout(250); await page.click('[data-boost="1"]'); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => FitnessOSApp.todayFacts().protein), p0 + 25, "booster logged 25 g");
  });

  await step("every Trends metric and range renders", async () => {
    await page.evaluate(() => FitnessOSApp.show("trends")); await page.waitForTimeout(200);
    const chips = await page.$$eval("[data-metric-chip]", els => els.map(e => e.dataset.metricChip));
    assert.ok(chips.length >= 10, "metrics: " + chips.join(","));
    for (const m of chips) {
      await page.click('[data-metric-chip="' + m + '"]'); await page.waitForTimeout(120);
      const box = await page.$eval("#chartBox", e => e.innerHTML.length);
      assert.ok(box > 0, m + " chart drawn");
    }
    for (const r of await page.$$("#rangeSeg button")) { await r.click(); await page.waitForTimeout(80); }
    await page.click("#recapBtn"); await page.waitForTimeout(300); assert.match(await sheetTitle(), /week/i); await closeSheet();
  });

  await step("Coach tab and question sheet", async () => {
    await page.evaluate(() => FitnessOSApp.show("coachhub")); await page.waitForTimeout(200);
    await page.click("#askBtn"); await page.waitForTimeout(250);
    assert.ok(await page.isVisible("#sheet"), "ask sheet open"); await closeSheet();
  });

  const MORE = ["posture", "bp", "photos", "claude", "phone", "profile", "checkin", "history", "backup", "classic"];
  for (const k of MORE) {
    await step("More menu opens: " + k, async () => {
      await page.evaluate(() => FitnessOSApp.openMore()); await page.waitForTimeout(150);
      await page.click('[data-more="' + k + '"]'); await page.waitForTimeout(450);
      assert.ok(await page.isVisible("#sheet"), "sheet visible");
      const txt = await page.$eval("#sheetBody", e => e.innerText.trim().length);
      assert.ok(txt > 30, "sheet has content (" + txt + ")");
      await closeSheet();
    });
  }

  await step("history sheet shows today's new workout", async () => {
    await page.evaluate(() => FitnessOSApp.openMore()); await page.waitForTimeout(150);
    await page.click('[data-more="history"]'); await page.waitForTimeout(400);
    const date = await page.evaluate(() => today());
    assert.match(await page.$eval("#sheetBody", e => e.innerText), new RegExp(date), "today's session listed");
    await closeSheet();
  });

  await step("rapid saves coalesce and storage matches memory", async () => {
    const before = await page.evaluate(() => window.__writes = 0);
    await page.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "fitnessOS_v1") window.__writes++; return o.call(this, k, v); }; for (let i = 0; i < 5; i++) persist(); });
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.__writes), 1, "5 saves in one tick write once");
    assert.deepEqual(await stored(), await inMemory());
  });

  await step("safety snapshot is valid and restorable", async () => {
    const snap = await page.evaluate(() => JSON.parse(localStorage.getItem(V2_BACKUP_KEY)));
    assert.equal(snap.version, 2); assert.ok(Array.isArray(snap.db.daily) && Array.isArray(snap.db.workouts));
  });

  await step("coach summary builds and validates", async () => {
    const s = await page.evaluate(() => FitnessOSApp.buildSummary());
    assert.ok(s.last14Days && s.recentWorkouts && s.templates, "summary fields");
    assert.ok(s.readiness && typeof s.stepFloor === "number");
    const p = await page.evaluate(() => FitnessOSApp.validatePlan({ schema: "fitness-os-coach-plan/1", forDate: today(), basedOn: today(), nextSession: { type: "Upper A", exercises: [{ name: "Barbell back squat", sets: 3 }, { name: "Leg press machine", sets: 2 }] } }));
    assert.deepEqual(p.nextSession.exercises.map(e => e.name), ["Leg press machine"], "unsafe lower-body work stripped");
  });

  await step("demos play, then rest; tap replays", async () => {
    await page.evaluate(() => FitnessOSApp.show("train")); await page.waitForTimeout(600);
    const vis = () => page.evaluate(() => [...document.querySelectorAll("#train svg.demo-svg")].filter(s => { const r = s.getBoundingClientRect(); return r.width && r.left >= 0 && r.right <= innerWidth && r.top < innerHeight && r.bottom > 0; }).map(s => s.animationsPaused()));
    assert.deepEqual(await vis(), [false], "visible demo playing");
    await page.waitForTimeout(8800);
    assert.deepEqual(await vis(), [true], "rests after a few reps");
    await page.click("#train .ex-stage.demo-idle"); await page.waitForTimeout(200);
    assert.deepEqual(await vis(), [false], "tap replays");
  });

  await step("Move better saves drills, skill levels and left/right checks without changing history", async () => {
    await page.evaluate(() => FitnessOSApp.show("home"));
    await page.click("#mbHome");
    await page.click('[data-mb="tab2"]');
    await page.check('[data-tick="side0"]');
    await page.click('[data-mb="tab3"]');
    await page.fill('[data-value="L0"]', "7");
    await page.locator('[data-value="L0"]').blur();
    await page.click('[data-mb="tab1"]');
    assert.ok(await page.isChecked('[data-option="legs"]'), "leg machines enabled by default");
    await page.uncheck('[data-option="legs"]');
    assert.equal(await page.evaluate(() => FitnessOSApp.sessionExercises("Lower A").length), 0);
    await page.check('[data-option="legs"]');
    await page.check('[data-option="pull"]');
    await closeSheet();
    const m = (await stored()).profile.moveBetter;
    assert.equal(m.reviews[0].L0, 7);
    assert.ok(m.days[await page.evaluate(() => today())].side0);
    const b = await page.evaluate(() => FitnessOSApp.sessionExercises("Upper B"));
    assert.equal(b.length, 6);
    assert.equal(b[1].name, "Assisted pull-up");
    assert.ok(b.every(e => e.sets === 2));
    assert.equal((await stored()).workouts.length, 61);
  });

  await step("reload keeps everything", async () => {
    const before = await inMemory(), storedBefore = await stored();
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(900);
    const after = await inMemory();
    assert.equal(after.daily.length, before.daily.length); assert.equal(after.workouts.length, before.workouts.length);
    const clean = r => JSON.stringify(Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && v !== ""))); // load drops empty fields
    const a = clean(after.daily.at(-1)), b = clean(before.daily.at(-1)), st = clean(storedBefore.daily.at(-1));
    assert.equal(a, b, "\nbefore(mem)=" + b + "\nbefore(stored)=" + st + "\nafter=" + a);
  });


  // A fresh browser profile for each weekday, including the return from a reload.
  async function openGuide(date,run) {
    const c=await browser.newContext({viewport:{width:360,height:740},timezoneId:'America/Toronto',reducedMotion:'reduce'});
    const p=await c.newPage();
    p.on('pageerror',e=>errors.push('guide: '+e.message));
    p.setDefaultTimeout(4500);
    await p.clock.setSystemTime(new Date(date+'T17:00:00Z'));
    await p.addInitScript(profile=>{
      if(!sessionStorage.getItem('guided-seed')){
        localStorage.setItem('fitnessOS_v1',JSON.stringify({profile,daily:[],workouts:[]}));
        sessionStorage.setItem('guided-seed','1');
      }
    },data.profile);
    const act=async a=>{await p.waitForTimeout(375);await p.click('[data-flow="'+a+'"]')};
    try{
      await p.goto(BASE,{waitUntil:'load'});
      await p.waitForTimeout(300);
      assert.equal(await p.evaluate(()=>today()),date);
      await run(p,act);
    }catch(e){console.log('Guide screen:',(await p.locator('body').innerText()).slice(0,550));throw e}
    finally{await c.close()}
  }
  await step('Three tabs, daily shortcuts, reversible practice and skills',()=>openGuide('2027-01-02',async p=>{
    assert.deepEqual(await p.locator('.tabbar .tab').allTextContents(),['Today','Food','Progress']);
    await p.click('#quickAdd');assert.ok(!await p.isVisible('#quickSteps'));await p.click('#sheetClose');
    await p.click('#daySteps');await p.fill('#quickSteps','700');await p.click('#sheetBody .btn.primary');
    assert.match(await p.innerText('#daySteps'),/700/);
    await p.click('#leftPractice');await p.click('#sideTimer');assert.match(await p.innerText('#sideDrill'),/coins/);
    await p.click('#sideSave');assert.match(await p.innerText('#leftPractice'),/Done/);
    await p.click('#leftPractice');await p.click('#sideSave');assert.doesNotMatch(await p.innerText('#leftPractice'),/Done/);
    await p.click('.tabbar [data-tab="trends"]');await p.click('#progressSkills');
    assert.match(await p.innerText('#sheetBody'),/Handstand/);await p.click('#sheetClose');
    await p.click('#progressChecks');assert.ok(await p.isVisible('[data-value="L0"]'));await p.click('#sheetClose');
    await p.click('.tabbar [data-tab="home"]');
    await p.click('#mbHome');await p.click('[data-mb="day0"]');await p.click('[data-mb="train"]');
    assert.match(await p.innerText('#session'),/Press & row/);
  }));
  await step('Guided strength, reload, undo, prefill, skip and one confirmed workout',()=>openGuide('2027-01-04',async(p,act)=>{
    assert.match(await p.innerText('#nextBtn'),/Start workout/);
    await p.click('#nextBtn');await act('pause');await act('pause');await act('next');
    assert.match(await p.innerText('#session'),/wall slides/i);
    await act('next');
    assert.match(await p.innerText('#session'),/Ready to lift/);
    assert.ok(!await p.isVisible('#liftClock'));
    await p.reload();await p.waitForTimeout(350);
    assert.match(await p.innerText('#session'),/Ready to lift/);
    await act('lift');assert.match(await p.innerText('#liftClock'),/45:00|44:59/);
    await act('liftPause');assert.match(await p.innerText('#liftClock'),/Resume/);
    await act('liftPause');
    await p.fill('#flow-weight','42.5');await p.fill('#flow-reps','9');await act('log');
    assert.ok(await p.isVisible('[data-flow="skipRest"]'));
    await p.reload();await p.waitForTimeout(350);
    assert.ok(await p.isVisible('[data-flow="skipRest"]'));
    await act('undo');assert.match(await p.innerText('#session'),/Set 1/i);
    await act('log');await act('skipRest');assert.match(await p.innerText('.flow-target'),/42.5 lb × 9/);
    await p.click('.tabbar [data-tab="food"]');await p.click('.tabbar [data-tab="home"]');
    assert.match(await p.innerText('#nextBtn'),/Resume workout/);
    await p.click('#nextBtn');await act('log');await act('skipRest');
    for(let i=0;i<5;i++)await act('skip');
    assert.equal(await p.evaluate(()=>db.workouts.length),0);
    await act('finish');await p.waitForTimeout(300);assert.match(await p.innerText('#sheetTitle'),/Session saved/);
    const result=await p.evaluate(()=>JSON.parse(localStorage.getItem('fitnessOS_v1')));
    assert.equal(result.workouts.length,1);
    const ex=result.workouts[0].exercises;
    assert.equal(ex.length,1);assert.equal(ex[0].sets.length,2);
    assert.deepEqual(ex[0].sets.map(s=>[+s.weight,+s.reps]),[[42.5,9],[42.5,9]]);
    assert.equal(result.profile.moveBetter.days['2027-01-04'].gym,undefined);
    assert.equal(result.profile.moveBetter.days['2027-01-04'].d0x2,true);
    await p.click('#sheetClose');assert.match(await p.innerText('#nextBtn'),/Review workout/);
  }));

  await step('Week plan lists live exercise targets without starting, crediting or changing anything',()=>openGuide('2027-01-02',async p=>{
    const capture=()=>p.evaluate(()=>JSON.stringify({flow:localStorage.getItem('fitnessOS_guided_day_v1'),drafts:Object.keys(localStorage).filter(k=>k.includes('move_draft')),workouts:db.workouts,plan:db.profile.moveBetter,xp:db.profile.arise?.xp}));
    const before=await capture();
    await p.click('#mbHome');
    const select=i=>p.click('[data-mb="day'+i+'"]');
    for(const [i,type] of ['Upper A','Lower A','Upper B','Lower B','Upper C'].entries()){
      await select(i);
      const expected=await p.evaluate(t=>FitnessOSApp.sessionExercises(t).map(e=>[e.name,e.sets+' × '+e.reps]),type);
      const preview=await p.locator('#sheetBody .mbLifts dl>div').evaluateAll(rows=>rows.map(row=>[row.firstElementChild.innerText,row.lastElementChild.innerText]));
      assert.deepEqual(preview,expected);
      assert.ok(preview.length>=5);
      assert.match(await p.innerText('#sheetBody .mbLifts h4'),/Lifting · 45 min/);
      const bounds=await p.evaluate(()=>{
        const body=document.querySelector('#sheetBody'),list=body.querySelector('.mbLifts').getBoundingClientRect(),cta=body.querySelector('[data-mb="train"]').getBoundingClientRect();
        return {right:body.scrollWidth-body.clientWidth,bottom:Math.round(cta.bottom-body.getBoundingClientRect().bottom),gap:cta.top-list.bottom};
      });
      console.log('Preview bounds',i,bounds);
      assert.ok(bounds.gap>=0&&bounds.right<=1&&bounds.bottom<=1,'Full preview and start button fit');
    }
    for(const i of [5,6]){
      await select(i);assert.ok(!await p.isVisible('.mbLifts'));assert.ok(!await p.isVisible('[data-mb="train"]'));
    }
    await p.click('#sheetClose');assert.equal(await capture(),before);
    await p.click('#mbHome');await p.click('[data-mb="tab1"]');await p.check('[data-option="pull"]');
    await p.uncheck('[data-option="legs"]');await p.click('[data-mb="tab0"]');await select(1);
    assert.ok(!await p.isVisible('[data-mb="train"]'));
    await select(2);assert.match(await p.innerText('.mbLifts'),/Assisted pull-up/);
    await select(0);assert.match(await p.innerText('.mbLifts'),/Neutral-grip lat pulldown/);
  }));
  await step('Lower day with direct gym start and independent home walk, edit minutes without double-counting',()=>openGuide('2027-01-05',async(p,act)=>{
    await p.click('#nextBtn');await act('lift');
    assert.match(await p.innerText('#session'),/Leg press machine/i);
    await act('log');await act('end');await act('finish');await p.click('#sheetClose');
    const read=()=>p.evaluate(()=>({count:db.workouts.length,type:db.workouts[0].type,day:db.profile.moveBetter.days[today()]}));
    assert.equal((await read()).type,'Lower A');assert.ok(!(await read()).day.d1x0);
    await p.click('#afterGym');await p.click('#walkClock');await p.click('#walkClock');await p.click('#sheetClose');
    assert.equal((await read()).day.homeBrisk,undefined);
    await p.click('#afterGym');await p.fill('#walkMinutes','9');await p.click('#walkSave');
    assert.equal((await read()).day.homeBrisk,9);
    await p.click('#afterGym');await p.fill('#walkMinutes','6');await p.click('#walkSave');
    assert.equal((await read()).day.homeBrisk,6);assert.equal((await read()).count,1);
    await p.click('#mbHome');assert.match(await p.innerText('#mbTotal'),/6 min this week/);
  }));

  await step('Skipped workouts have no credit and Sunday offers review',()=>openGuide('2027-01-03',async(p,act)=>{
    assert.match(await p.innerText('#nextBtn'),/Weekly review/);
    await p.click('#mbHome');await p.click('[data-mb="day3"]');await p.click('[data-mb="train"]');
    await act('skip');await act('skip');await act('lift');
    for(let i=0;i<5;i++)await act('skip');
    await act('finish');
    assert.equal(await p.evaluate(()=>db.workouts.length),0);
    assert.equal(await p.evaluate(()=>db.profile.moveBetter?.days?.[today()]?.gym),undefined);
  }));



  await step('Today on phone, foldable and desktop, plus early exit with undo',()=>openGuide('2027-01-04',async(p,act)=>{
    for(const [width,height] of [[344,760],[412,915],[768,890],[1280,800],[360,740]]){
      await p.setViewportSize({width,height});
      const box=await p.evaluate(()=>{
        const h=document.getElementById('home'),primary=document.getElementById('nextBtn');
        return {width:h.scrollWidth-h.clientWidth,extra:h.scrollHeight-h.clientHeight,
          training:Math.round(primary.getBoundingClientRect().bottom-h.getBoundingClientRect().bottom)};
      });
      console.log('Today layout',width,height,box);
      assert.ok(box.width<=1&&box.training<=0&&box.extra<=1,'Today actions fit '+width+'×'+height);
    }
    await p.click('#nextBtn');await act('next');await act('next');await act('lift');
    const pos=await p.evaluate(()=>{
      const s=document.querySelector('#session'),log=s.querySelector('[data-flow="log"]');
      return {extra:s.scrollHeight-s.clientHeight,width:s.scrollWidth-s.clientWidth,log:Math.round(log.getBoundingClientRect().bottom-s.getBoundingClientRect().bottom)};
    });
    console.log('Strength layout',pos);
    assert.ok(pos.width<=1&&pos.log<=0,'Log set is in reach');
    await act('end');assert.ok(await p.isVisible('[data-flow="finish"]'));await act('undo');
    assert.ok(await p.isVisible('[data-flow="log"]'));
    await act('log');await act('end');await act('finish');
    const w=await p.evaluate(()=>db.workouts[0]);
    assert.equal(w.exercises.length,1);
    assert.equal(w.exercises[0].sets.length,1);
    assert.equal(w.exercises[0].sets[0].weight||'','');
  }));


  await step("no page or console errors during the whole run", async () => { assert.deepEqual(errors, []); });

  await browser.close();
  const fails = results.filter(r => r[0] === "FAIL");
  console.log("\n" + (results.length - fails.length) + "/" + results.length + " passed");
  process.exit(fails.length ? 1 : 0);
})();
