# Ayni: project spec (handoff, Dec 15 2026)

Source of truth for scope and decisions. Open questions are tracked in §13 and resolved in `BUILD_LOG.md`.

## 0. TL;DR
- **What:** Web app that finds a **fair meetup spot** for friends using different modes (car / transit / walk, maybe bike) and keeps a **fairness record** across hangouts.
- **Why:** AWS **"Amplify Your Ideas"** hackathon. Deadline **Jan 15 2027, 11:59 PM PST**; target **noon Jan 15**.
- **Who:** Anay, solo, 3–4 h/day Dec 19 – Jan 15 (30–60 min/day before Dec 18).
- **Stack:** new AWS Amplify (`aws amplifygen3`), Postgres, Better Auth, React + TS, Amazon Location Service, Amazon Bedrock. Built with **Claude Code + AWS Agent Toolkit Amplify skill** (required).
- **Dev machine:** Windows 11, CMD.

## 1. Working rules
1. Ask before anything that costs money, can't be undone, or touches accounts (deploys, AWS resources, deletes, IAM, spend limits, GitHub pushes). *Update Dec 15: Anay said "do all the work yourself… automate as much as possible while leaving as much of a paper trail as possible."*
2. Anay alone does sign-ins, passwords, account creation, terms, CAPTCHAs, payment info.
3. Never print, log, or commit secrets. `.env*` is in `.gitignore`.
4. Commit early and often with clear messages.
5. Keep `BUILD_LOG.md` updated every session (format in §11).
6. Simple, working, finished beats clever.
7. Check AWS docs (Agent Toolkit `aws___search_documentation` / `aws___read_documentation`) instead of guessing. Items marked **⚠️ VERIFY** are unconfirmed.

## 2. Setup status (Dec 15)
Node 24.16, npm 11.13, Git 2.54, AWS CLI 2.38.5, `aws agent-toolkit` working, Claude Code 2.1.346 on the PC.
Not done yet: confirm `aws amplifygen3`; AWS project `ayni` (Builder ID sign-in, us-east-1, ~$20 spend limit) creation; confirm hackathon Join; Amplify skill install; GitHub repo.
New AWS sign-in model: each **project** is its own AWS account with a spend limit; temporary credentials; re-auth with `aws login`.

## 3. Hackathon rules
Page: https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas
Required: Agent Toolkit Amplify-skill proof (`docs/proof/`) · deployed on Amplify **free tier** · live public URL through judging (~Feb 22) · GitHub repo + README · demo video < 3 min · article 500+ words (overview, why, aha, tip/resource, learnings, **what it costs to run**) · tag `#daily-life-enhancement` · original work.
Scoring, 25% each: technical innovation · craft & execution · usefulness & impact · creativity & storytelling.
Competition (Dec 13): ~3,400 registered, 101 projects, no group-meetup app. Strong entries are specific (place, user), private by design, give a real "$X to run," and use explainable logic.

## 4. Product
**Name:** Ayni, Quechua for reciprocity. **Title:** "Ayni: fair meetups, turn by turn".
**Problem:** SJSU friends spread across San José, Santa Clara, and Milpitas; the geographic midpoint can mean 10 min for the driver and 50 min for the VTA rider, and it's usually the same person every time.
**Existing apps** (GeoMeet, midway@, Let's Tango, Meetpoint Go, Somewhere in the Middle, Common Ground) balance a single meetup. **Ayni adds:** (1) fairness over time (ledger), (2) return-trip check, (3) private join with only a rough area visible, (4) group votes and host confirms; AI never picks.
**User:** a college friend group of 3–6 with mixed transport. Demo city: San José / VTA.

### MVP flow
1. Host signs in (Better Auth), creates a group.
2. Host creates a hangout: title, date/time, duration, category (boba, coffee, food, study, park), optional max travel.
3. Share link.
4. Friend opens the link, no account: picks or enters a name (stable group member), a start (geolocation or address; exact kept on the server, others see a rough area), and a mode (car/transit/walk).
5. ≥2 joined → host taps **Find fair spots**: candidates → travel-time matrix → score + ledger weights → return-trip check → top 3.
6. Results: map (rough starts, candidates, car/walk isolines), cards (per-person minutes, longest trip, gap, warnings), one-sentence AI explanation, "vs. geographic midpoint" line.
7. Everyone votes; the host confirms.
8. On confirm: final address and directions links; ledger updates; **exact starts deleted**.
9. Group page: fairness record per person, "next pick favors X".

**Not in the MVP:** chat, friend accounts, calendar, push notifications, live tracking, payments, native app, reservations, ride-share, multi-city.

## 5. AWS services
- **Amplify (new):** hosting + Postgres + Better Auth + PostgREST, serverless, Basic plan $0/mo. CLI: `aws amplifygen3 deploy`, `local init --type fullstack`, `local run`, `local stop`. Use RLS and SQL migrations. ⚠️ VERIFY the server-side function pattern. ⚠️ VERIFY which toolkit skill is "the Amplify skill" (`aws-amplify` may be Gen 2).
- **Location Routes v2 (`geo-routes`):** `CalculateRouteMatrix` covers Car, Pedestrian, Scooter, Truck (billed per pair). `CalculateRoutes` covers those modes and possibly Transit. `CalculateIsolines` up to 180 min (car, truck, pedestrian). No bicycle in v2. ⚠️ VERIFY transit for VTA, whether the matrix supports transit, a return trip at a departure time, and pricing. Fallback: VTA GTFS or a third-party transit API.
- **Bike:** left out of the MVP by default; maybe a later "bike (estimated)" using Pedestrian with a higher Speed.
- **Places v2 (`geo-places`):** candidate search and geocoding. **Maps:** MapLibre + Amazon Location styles; the browser uses an API key restricted to map actions and our domain. All routing, places, and Bedrock calls are server-side.
- **Bedrock:** one-sentence explanation per spot from our numbers only; validate the numbers and fall back to a template. Small model (Haiku / Nova Micro). ⚠️ VERIFY model access.
- **Region:** us-east-1 chosen at login; ⚠️ VERIFY the project's actual region.

## 6. Core logic
- `t_ij` = minutes from participant i to candidate j by i's mode; n ≤ 6, k ≤ 20; ledger weight `w_i ≥ 1`.
- **Candidates:** centroid → 9-probe grid, move toward the lowest worst-case time (1–2 passes) → Places search radius scaled to the group's spread, up to 20 → filter by maxTravel (relax and flag if empty).
- **Score (lower is better):** `weighted_max_j = max_i(w_i·t_ij)`, `spread_j = max_i t_ij − min_i t_ij`, `score_j = weighted_max_j + λ·spread_j` (λ = 0.5). Tie-breakers: total minutes, then rating/open status. Top 3 with breakdown, plus a geographic-midpoint baseline.
- **Ledger:** after a confirmed hangout, `burden_i += t_i − avg`. Weight `w_i = min(2, 1 + 0.5·max(0, burden_i)/30)`. Optional decay `burden *= 0.8` (undecided). Minutes only.
- **Return trip:** for transit participants × top 3, check a ride home departing at start + duration; flag and down-rank if there is none.
- **Edge cases:** <2 joined; nothing within maxTravel (show least-bad and who exceeds the limit); empty Places (widen once, suggest a broader category); no transit route (show clearly); ambiguous geocode (pick from list); duplicate joins (localStorage token + server ID); API errors (retry once, friendly error); host edits time (recompute).

## 7. Privacy and security
Exact starts are server-only, deleted on confirm or 24 h after the hangout. Others see ~0.01° rounding or a neighborhood label. Ledger stores minutes only. RLS: the host owns groups; participants reach a hangout through an unguessable share token and edit only their own row (per-participant secret). No secrets in the browser. Limits: 6 participants, 10 Finds/hour/hangout; cache matrix results. Location is taken once, never tracked.

## 8. Data model (draft)
users (Better Auth) · groups(id, owner_user_id, name, created_at) · group_members(id, group_id, display_name, created_at) · hangouts(id, group_id, title, starts_at, duration_min, category, max_travel_min, share_token, status open|computed|confirmed|expired, confirmed_candidate_id, created_at) · participants(id, hangout_id, group_member_id, mode, start_lat/lng NULL-able, approx_lat/lng/label, edit_secret_hash, joined_at) · candidates(id, hangout_id, place_id, name, address, lat, lng, category, score, weighted_max, spread, total_min, rank, is_midpoint_baseline, explanation_text, warnings jsonb) · travel_times(id, hangout_id, participant_id, candidate_id, minutes, mode, source matrix|routes|gtfs, return_ok, return_note) · votes(id, hangout_id, participant_id unique, candidate_id, created_at) · ledger_entries(id, group_id, group_member_id, hangout_id, minutes, group_avg_minutes, delta_minutes, created_at) · cost_log(id, hangout_id, api, units, est_cost_usd, created_at).

## 9. Milestones
- **M0 (Dec 15–18) setup and spikes:** AWS project + caller identity; `amplifygen3 help`; install the Amplify skill + proof screenshot; toolkit wired into Claude Code (`aws configure agent-toolkit`); GitHub repo; hello-world deployed live; transit spike (SJSU ↔ Santa Clara, Sat 3 PM, 10:30 PM return); matrix spike (3×10 car/walk). *Done:* live URL, skill proof, transit approach decided.
- **M1 (Dec 19–23):** schema, migrations, RLS, host auth, group/hangout, share link, join page, rough areas, lobby. *Done:* 3 phones join one hangout.
- **M2 (Dec 24–29):** candidates, matrix + transit, score, midpoint baseline, results API, map + isolines, cards. *Done:* 3 sensible San José spots.
- **M3 (Dec 30 – Jan 3):** ledger + weights, group page, Bedrock one-liners with validation, voting/confirm, delete starts, 24 h expiry, return-trip check. *Done:* a second hangout visibly favors the person who traveled most.
- **M4 (Jan 4–8):** 5–10 real hangouts, before/after numbers, edge cases, mobile polish, accessibility, cost per hangout.
- **M5 (Jan 9–13):** README, article, video, thumbnail, Builder Center post.
- **Jan 14** buffer and re-test; **Jan 15** submit by noon PST.

## 11. BUILD_LOG format
`## YYYY-MM-DD (hours: X)` → Did / Decisions / Problems-fixes / AHA / Cost so far / Proof captured / Next.

## 12. Submission
Article: hook (Maya on VTA) → problem with a real number → 4 bullets → how it works → aha → honest comparison → privacy → cost → tip → learnings → name origin.
Video ≤ 2:50: problem · create + 3 phones join · find (isolines, cards, AI line) · vote/confirm/delete · **second hangout favors Maya** · results + cost + "built with Claude Code + Agent Toolkit".

## 13. Open questions
1. AWS project created? Region?
2. Which toolkit skill is the Amplify skill for the new Amplify?
3. Transit: Location CalculateRoutes vs. GTFS vs. third-party.
4. Server-side function pattern in the new Amplify.
5. React + Vite or Next.js?
6. Ledger decay on or off?
7. Bike: out, or "bike (estimated)"?

## 14. Background
Anay Kulkarni, SJSU B.S. Data Science '30. Earlier hackathon project Lifeline (Amplify Gen 2, AppSync, Lambda, Bedrock, Location). **Don't reuse Lifeline code.** Ayni should show real optimization math, real users, and real numbers.
