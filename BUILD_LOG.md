# Ayni build log

Running log of every work session. Feeds the article and demo video.

## 2026-12-15 (hours: 0.5)
- Did: Wrote the project handoff spec (`docs/HANDOFF.md`). Created the local repo skeleton: README stub, `.gitignore` (blocks `.env*` from the start), this log, `docs/proof/`, `scripts/spikes/`.
- Decisions: Repo name `ayni`, branch `main`. Claude Code does the work and runs commands; Anay handles sign-ins, accounts, terms, and payments.
- Problems / fixes: The Claude Code session runs in a cloud container, but AWS credentials and the Agent Toolkit are on Anay's Windows PC. Fix: connect the PC through Remote Control.
- AHA: —
- Cost so far: $0
- Proof captured: none yet
- Next: Connect the PC, run `aws sts get-caller-identity` and `aws amplifygen3 help`, then find and install the Amplify skill.
- Update (same session): Built `core/`, the deterministic fairness engine, before any AWS work since it has no cloud dependency. 17 unit tests pass (`cd core && npm test`).
  - Decision: the "second hangout favors Maya" money shot is now a unit test, so the demo's key claim is checked in code.
  - Decision: the LLM explanation can only use numbers we computed; anything else falls back to a template (`explain.ts`).
  - AHA: Reproducing the money shot required fresh-pick numbers where the "drivers" spot wins narrowly. With Maya's +20 min burden (weight 1.33), her 25 min counts as 33, which flips the pick to the "VTA-friendly" spot. The ledger nudges close calls and doesn't override big differences.

## 2026-12-21 (hours: 0.25)
- Did: Anay created the public GitHub repo `anayk08/ayniFinal`. Replayed the 3 local commits on top of its initial commit (the Ayni README replaces the placeholder) and pushed to `main`. Added the empty `docs/proof/` and `scripts/spikes/` folders.
- Decisions: Push straight to `main`, no PRs (solo project; the commit history is the paper trail for the contest window).
- Problems / fixes: Remote Control lists the PC folder `C:\Users\anayk\ayni` as "not available" to cloud sessions. Likely fix: update the Claude desktop app, or run Claude Code locally in that folder.
- Cost so far: $0
- Proof captured: none yet
- Next: AWS identity check, `aws amplifygen3 help`, find and install the Amplify skill (+ screenshot), hello-world deploy, transit and matrix spikes.
