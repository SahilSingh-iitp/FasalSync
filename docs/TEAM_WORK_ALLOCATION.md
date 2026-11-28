# Four-workstream ownership plan

The capstone report names Sahil Singh Yadav, Aman, Mukund, Soudeep and Samridhi. It groups Mukund & Soudeep together in one contribution row. This repository therefore uses four workstreams with five contributors.

## Workstream 1 — Sahil: backend and marketplace rules
**Own:** `server/src/`, `database/migrations/`, `database/seeds/`
- Own API contracts, auth, role permissions, listing/demand/offer lifecycle.
- Protect offer acceptance with PostgreSQL transactions and row locks.
- Review any PR that changes marketplace business rules.
**First tasks:** finish ownership checks for offer listing; add tests for duplicate and concurrent acceptance; add edit/pause listing endpoints.

## Workstream 2 — Aman: frontend
**Own:** `apps/web/`
- Build mobile-first farmer and buyer journeys.
- Complete demand creation, offer submission and offer acceptance screens.
- Add loading, empty, validation and error states.
**First tasks:** add buyer demand form; add farmer offer form; add authenticated route guards.

## Workstream 3 — Mukund + Soudeep: AI/ML
**Own:** `ai-ml/`
- Improve explainable match scoring with tests and documented weights.
- Build onboarding assistant prompts/rules; integrate Gemini only after API key and safety review.
- Add demand analytics and evaluate on synthetic sample data.
**First tasks:** add test cases for grade/quantity/location/price; return reason codes; document input/output JSON.

## Workstream 4 — Samridhi: QA, integration and deployment
**Own:** `.github/`, `docs/`, tests and deployment support.
- Validate end-to-end flows, role permissions and failure cases.
- Maintain issue board, setup docs, CI and deployment checklist.
- Review PRs for test evidence and documentation.
**First tasks:** add API integration tests; write manual test checklist; verify Docker setup on a clean machine.

## Shared rules
- Work in branches: `feat/<module>-<task>` or `fix/<module>-<task>`.
- Never push directly to `main`; use pull requests.
- Keep one owner per folder. Ask the owner before changing another team's module.
- Every feature PR includes: purpose, screenshots or API examples, test steps and known limitations.
- Never commit `.env`, tokens, passwords or real farmer data.
