# Daily Claude review for Fitness OS

Fitness OS sends one small daily summary to your private Worker. A Claude scheduled task reads it each evening, adjusts the next session and daily targets, and writes a plan back. The app picks the plan up the next time it opens and uses it in **Train** and **Coach**.

The Worker stores only three rows (the latest summary, the latest plan and the hashed coach keys) and overwrites them in place. That's a few KB in D1, well within the free tier. The encrypted backup system is unchanged.

```
Fitness OS ──PUT /coach/summary──▶ Worker (2 rows) ◀──GET /coach/agent/summary── Claude task
Fitness OS ◀──GET /coach/plan──── Worker          ◀──PUT /coach/agent/plan──── Claude task
```

## When a day counts as reviewable

The app uploads only when today has a check-in with weight or sleep, **and** at least one of:

- a logged session
- two or more planned meals ticked
- 5,000 or more steps

Before running, the scheduled task checks the same rule, plus whether that day has already been reviewed.

## Setup (about 2 minutes)

The Worker deploys automatically from GitHub Actions whenever `fitness-sync/` changes, so there's nothing to do in Cloudflare.

1. In Fitness OS, open **Coach → Daily Claude review**. Enter your cloud sync passphrase and choose **Connect**. The passphrase is used once and never stored. Your Worker creates two random keys and keeps only their SHA-256 hashes:
   - the **app key** stays on this device and can only upload summaries and read plans;
   - the **agent key** goes into the prompt the app shows you, and can only read summaries and write plans.
2. In Claude, open **Settings → Capabilities** and allow `fitness-os-sync.rkaura94.workers.dev`.
3. In Claude, create a **scheduled task** that runs daily at about 9:30 PM, and paste the prompt the app copied for you.

Choosing **Reconnect** rotates both keys. Paste the new prompt into the scheduled task when you do.

## Scheduled task prompt (reference)

The app fills in your Worker URL and agent key for you. This is the same text.

```text
You are my strength and nutrition coach for my app Fitness OS. Do this once, then stop.

WORKER = https://fitness-os-sync.<you>.workers.dev
TOKEN  = <agent key shown once by the app>

1. Run: curl -sS -H "Authorization: Bearer TOKEN" WORKER/coach/agent/summary
   Save the JSON. If the request fails, reply "Fitness OS review failed: <error>" and stop.

2. Stop and reply "No Fitness OS review today: <reason>" if any of these is true:
   - summary is null
   - summary.sufficient is false
   - summary.date is more than 1 day before today (America/Toronto)
   - currentPlan.basedOn equals summary.date (already reviewed)

3. Review the data: last14Days (7-day average weight vs the prior week, waist, sleep, resting HR,
   blood pressure, hip score, energy, steps, calories, protein, notes) and recentWorkouts
   (each exercise's sets, reps, RIR), compared with summary.rulesSuggestion and summary.context.

4. Hard rules:
   - Machines first, dumbbells only when no machine exists. Full-body plan: legs every session on leg press (knees to about 90°), leg extension, seated or lying leg curl, hip abduction and seated calf raise at RIR 2–3, skipped for the day when the hip flares. Never barbell squats, deadlifts, lunges or free-weight lower-body work.
   - Target about 9–12 hard sets per major muscle per week; isolation for arms, lateral raises and calves may go to RIR 1–2.
   - Respect readiness (red: no increases, one fewer set; amber: no increases) and the planned lighter week every 6th week.
   - Prescribed RIR is 2–4. Never program sets to failure.
   - Increase an exercise's load only if, last time, every set reached the top of its rep range with RIR >= 2.
     Use the smallest step: +2.5 lb when the load is under 30 lb, otherwise +5 lb.
   - If any set had RIR <= 1 or reps fell below the range, keep the load or reduce it 5–10%.
   - Keep calories 1,800–2,600 and protein 160–200 g unless the trend clearly justifies otherwise.
   - If the 7-day BP average is >= 140/90, any reading is >= 180/120, or notes mention new or worse
     hip/back symptoms, chest pain or dizziness: do not increase any load, and add a flag telling me to
     contact my clinician. Never give medication advice.
   - Use exercise names exactly as they appear in summary.templates.

5. Write plan.json in exactly this shape:
   {
     "schema": "fitness-os-coach-plan/1",
     "forDate": "<summary.rulesSuggestion.forDate, or tomorrow if that is missing>",
     "basedOn": "<summary.date>",
     "generatedAt": "<ISO timestamp>",
     "headline": "<one sentence, max 160 characters>",
     "notes": ["<max 4 short, specific observations or actions>"],
     "flags": ["<only for safety concerns, max 3>"],
     "targets": {"calories": 2300, "protein": 180, "steps": 8000, "sleepHours": 7.5},
     "nextSession": {
       "type": "Upper A | Upper B | Upper C | Easy conditioning",
       "note": "<optional, max 200 characters>",
       "exercises": [
         {"name": "...", "sets": 2, "repsLow": 10, "repsHigh": 12, "load": 40, "rir": 3, "cue": "<max 160 characters>"}
       ]
     }
   }
   Use null for load when there is no history.

6. Run: curl -sS -X PUT -H "Authorization: Bearer TOKEN" -H "Content-Type: application/json" --data @plan.json WORKER/coach/agent/plan
   Confirm the response contains "ok": true.

7. Reply with three lines: what changed, why, and anything I should watch tomorrow.
```

## Privacy

- **What's in the summary:** the last 14 days of check-ins (including notes and blood pressure), the last 10 workouts, today's meal count, your targets, and the fixed training context. Preview it any time from **Coach → Daily Claude review → What gets sent**.
- **Where the app key lives:** only in that device's local storage, under a name that's never exported or included in cloud backups.
- **Turning it off:** choose **Disconnect this device** in the app, or **Reconnect** to revoke both old keys.
