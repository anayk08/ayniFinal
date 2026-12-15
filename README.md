# Ayni: fair meetups, turn by turn

> Other apps make one hangout fair. Ayni makes sure it's never always the same friend's turn to travel.

**Ayni** (Quechua: *reciprocity*, "today I help you, tomorrow you help me") finds a fair meetup spot
for a group of friends who get there by different means (car, VTA transit, walking), and keeps a
**fairness record** across hangouts so the same person isn't always stuck with the long trip.

Built for the AWS **Amplify Your Ideas** hackathon (category: `#daily-life-enhancement`).

## Status
🚧 Milestone 0: setup and spikes. See [`BUILD_LOG.md`](BUILD_LOG.md).

## Planned features (MVP)
- **Fair now:** ranks spots by the longest (ledger-weighted) trip plus the gap between longest and shortest trip.
- **Fair over time:** a per-group ledger of extra minutes traveled shifts future picks toward whoever carried more.
- **Can everyone get home?** Checks the transit ride home after the hangout ends.
- **Private join:** friends join from a link, with no account; others only see a rough (~1 km) area; exact starts are deleted on confirm.
- **The group decides:** Ayni suggests and explains, the group votes, the host confirms. AI never picks the spot.

## Stack
AWS Amplify (new) · Postgres + RLS · Better Auth · React + TypeScript · Amazon Location Service (Routes, Places, Maps) · Amazon Bedrock

Setup instructions, architecture, privacy details, and running costs will be added as they're built.
