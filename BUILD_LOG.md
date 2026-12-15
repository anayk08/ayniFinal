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
