# Testing checklist

## Manual MVP journey
1. Register a farmer and a buyer with different email addresses.
2. Sign in as farmer; create a produce listing.
3. Sign in as buyer; add produce to the cart, change a quantity, check the subtotal, place an order, and confirm the cart clears only after success.
4. Sign in as farmer; confirm the new order and advance delivery through preparation, pickup, transit, and delivered. Confirm buyer order history shows each timestamp and buyer notifications appear.
5. Try cancelling an unconfirmed order as buyer and verify stock is restored; confirm a farmer-confirmed order cannot be cancelled.
6. Sign in as buyer; create a demand using `POST /api/demands`.
7. Sign in as farmer; select a compatible active listing and submit an offer.
8. Sign in as buyer; accept an offer and confirm listing quantity decreases.
9. Accept further offers until demand is fulfilled; confirm `accepted_quantity` never exceeds requested quantity and transaction records exist.
10. Verify a direct checkout cannot purchase stock already reserved by an accepted demand offer.
11. Use “Forgot password?” from sign in. In local development, open the displayed reset link, change the password, and verify the new password works while the link cannot be reused.
12. Open the app in a fresh browser tab to see the field intro, then test Skip and the system reduced-motion setting.

## Required edge cases
- Buyer cannot create farmer listing.
- Farmer cannot create buyer demand.
- User cannot accept an offer for another buyer's demand.
- Offer greater than remaining quantity is rejected.
- Duplicate acceptance is rejected.
- Concurrent acceptance cannot over-allocate demand.
- Incompatible crop/unit/grade is filtered by matching.
- Empty analytics input returns a safe empty result.

## Matching engine checks
From `ai-ml`, run `python -m pytest -q`. The suite covers crop compatibility, supported unit conversions, partial and full quantity fit, accepted demand quantity, explicit grade alternatives, budget enforcement and missing price, expiry/status/stock filters, coordinate distance and missing coordinates, collective capacity, explanations, adjustable weights, and FastAPI request contracts.

Run the server unit tests with `cd server && npm test`; they cover unit conversion, reservation validation, authenticated assistant access, public pre-auth guidance restrictions, recommendation access and inventory helpers. Run the AI suite from `ai-ml` with `python -m pytest -q`; it includes mocked assistant provider tests for evidence-grounded extraction, pre-auth no-preview behavior, corrections, Hindi, redaction, provider failure, route contracts and the preserved legacy review route. These tests do not call Gemini or require an API key.

Run PostgreSQL integration tests against a disposable database with `docker compose --profile test up --build --abort-on-container-exit --exit-code-from integration-tests integration-tests`. The test profile creates an isolated `fasalsync_test` database on temporary storage. The suite checks all migrations and reruns the migrator, checkout idempotency and quantity precision, concurrent stock allocation, cancellation/restoration and order transitions, concurrent offer acceptance, delivery history/outbox delivery, and single-use/expired password reset tokens. It refuses to run if `DATABASE_URL` does not point to a database named `fasalsync_test`.

Build the web app with `cd apps/web && npm run build`. The Express recommendation and assistant routes can also be exercised using Docker and signed farmer/buyer JWTs. To verify the live assistant provider, set `GEMINI_API_KEY` in the root `.env`, rebuild/restart the `ai-ml` service, sign in on the website, and try the assistant. Never use a real key in test fixtures or frontend configuration.

The Express recommendation routes require a real PostgreSQL database and signed JWT to exercise end to end. Use buyer and farmer accounts after `docker compose up --build`, then call the role-protected endpoints in `docs/API.md`. Recommendations never modify stock; offer acceptance and checkout both reserve against current inventory.
