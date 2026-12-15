# Ayni: notes for Claude Code

Read `docs/HANDOFF.md` (full spec) and the latest entry in `BUILD_LOG.md` before starting.

- Anay's dev machine: Windows 11, **CMD** (not PowerShell or WSL). Give CMD syntax.
- Claude does the work end to end and leaves a paper trail: commit often with clear messages,
  append a `BUILD_LOG.md` entry every session, and save proof screenshots in `docs/proof/`.
- Anay alone handles sign-ins, passwords, account creation, accepting terms, CAPTCHAs, and payment.
- Confirm with Anay before anything that costs money or can't be undone (paid tiers, raising spend limits, deleting resources, IAM changes).
- Never print, log, or commit secrets. `.env*` and `amplify_outputs*.json` are gitignored.
- Fairness math lives in `core/` (pure TS, unit tested). Keep it deterministic; AI only explains, never picks.
- Prefer simple and finished over clever.
