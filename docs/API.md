# API reference

Backend base URL: `http://localhost:4000`. JSON request/response bodies unless noted.

## Authentication
- `POST /api/auth/register` — `{fullName,email,password,role,phone?,location?,businessName?}`. Role: `farmer` or `buyer`.
- `POST /api/auth/login` — `{email,password}`. Returns `{user,token}`.
- `POST /api/auth/forgot-password` — `{email}`. Returns a generic response to prevent account discovery; in development without SMTP, returns a local reset link for manual testing.
- `POST /api/auth/reset-password` — `{token,password}`. Reset links expire after 30 minutes and can be used once. Configure SMTP to send reset emails outside local development.
- Protected endpoints require `Authorization: Bearer <token>`.

## Farmer and products
- `GET /api/farmers/me` — current farmer profile.
- `PUT /api/farmers/me` (farmer) — `{location}`; updates the signed-in farmer's location.
- `GET /api/products?crop=tomato` — active listings.
- `GET /api/products/:id` — active listing details with seller and review summary.
- `GET /api/products/mine` (farmer) — current farmer's listings, including paused listings.
- `POST /api/products` (farmer) — `{crop,description?,quantity,unit,grade,location,pricePerUnit,availableUntil?}`.
- `PUT /api/products/:id` (owning farmer) — replace listing details.
- `PATCH /api/products/:id/status` (owning farmer) — `{status:"active"|"paused"}`.

## Buyer demands and offers
- `GET /api/demands` — open/partially fulfilled demands.
- `GET /api/demands/mine` (buyer) — current buyer's open/partially fulfilled demands.
- `DELETE /api/demands/:id` (owning buyer) — cancel an open or partially fulfilled demand.
- `GET /api/buyers/me` — current buyer profile.
- `PUT /api/buyers/me` (buyer) — `{location,businessName?}`; updates the signed-in buyer's profile.
- `POST /api/demands/:id/offers` (farmer) — `{offeredQuantity,pricePerUnit,productId,message?}`; the listing must be active, owned by the farmer, and compatible with the demand's crop, grade, units, and maximum price.
- `GET /api/demands/:id/offers` (authenticated; tighten ownership/visibility policy before production).
- `POST /api/demands/offers/:offerId/accept` (buyer who owns demand) — locks and revalidates the listing, reserves stock, and accepts the offer in one DB transaction.

## Transactions and integrations
- `GET /api/transactions/mine` — current user's transactions.
- `POST /api/orders` (buyer) — `{deliveryLocation,items:[{productId,quantity,pricePerUnit}]}`; validates current prices and reserves stock in a database transaction. Send a UUID `Idempotency-Key` header so retries return the original order without reserving inventory twice. Quantity supports at most two decimal places.
- `GET /api/orders/mine` — current buyer's orders or farmer's orders containing their listings.
- `PATCH /api/orders/items/:itemId/status` — farmers can set `{status:"confirmed"|"completed"}` for their own items; buyers can set `{status:"cancelled"}` for their own items before farmer confirmation.
- `PATCH /api/orders/items/:itemId/delivery` (owning farmer) — `{status:"preparing"|"ready_for_pickup"|"in_transit"|"delivered",note?}`. Delivery moves forward one state at a time; `GET /api/orders/mine` includes delivery status and event history for each order item.
- `POST /api/orders/items/:itemId/reviews` (owning buyer) — `{rating:1..5,comment?}`; only available after the item is completed and one review is allowed per buyer.
- `GET /api/notifications` (authenticated) — current user's in-app notifications and unread count.
- `PATCH /api/notifications/:id/read` (owner) — mark a notification as read.
- Order and delivery changes enqueue notification rows in the same database transaction. The server worker moves outbox events into the in-app inbox; no external push/SMS provider is configured.
- Health: `GET /health`.

## Matching and recommendations
Recommendations are advisory. The Node API enforces the session role and buyer ownership before calling the private FastAPI service. Do not call or publish the AI container directly in Docker deployments.

- `GET /api/recommendations/demands` (farmer) — ranked open buyer requests matched against the current farmer's active listings.
- `GET /api/recommendations/farmers` (buyer) — recommendations for farmers who may fulfil the current buyer's open demands.
- `GET /api/recommendations/products` (buyer) — product recommendations against open buyer demands, or browse filters such as `crop`, `unit`, `grade`, `location`, `quantity`, `maxPrice`, and `requiredBy`.

Each recommendation returns a candidate ID/type, `match_score` from 0 to 100, per-criterion scores, human-readable reasons and limitations, and current availability. Recommendations do not reserve stock or allocate offers. Accepting a linked farmer offer decrements that listing's stock transactionally. Older accepted offers that were not linked to a listing are conservatively subtracted from each of the farmer's listings; this fallback can understate stock. Checkout also locks listings and respects current availability.

The internal FastAPI service documents its request schemas in its OpenAPI spec inside the Docker network. Its matching routes are `POST /matching/demand/farmers`, `/matching/buyer/farmers`, `/matching/farmer/demands`, and `/matching/buyer/products`.

The initial weights live in `ai-ml/matching/config.py` and are provisional product choices, not scientifically validated. Crop compatibility and quantity have the highest initial weights; quality, price, and distance follow; delivery and saved preference signals are lower because these data are sparse or absent. Scores are renormalized across criteria with real input data. Current PostgreSQL records do not contain coordinates, saved buyer preferences, delivery methods, grade equivalences, or separate reservation records. Those criteria are returned as unavailable until reliable data and explicit policies exist. Checkout decrements `products.quantity` while holding a row lock.

## AI onboarding assistant
The authenticated web widget sends messages through the Express gateway. Requests require a farmer or buyer JWT; Express derives the role from that token, limits usage to 30 messages per 15 minutes, validates input, and forwards to the private FastAPI service.

- `POST /api/assistant/chat` (farmer or buyer) — `{context,language,message,history,state}`. Context is `onboarding`, `listing`, `demand`, or `marketplace`; listing is farmer-only and demand is buyer-only. Language is `en` or `hi`.
- `POST /api/assistant/onboarding-chat` (public, rate limited) — `{role,language?,message,history?}` for sign-in/sign-up guidance only. This route allows only `preauth` conversation mode, sends no account state, returns no preview, and cannot create or change an account. Do not include passwords or sensitive account details.
- The response includes a natural-language reply, validated conversation state, missing fields, and optionally a `profile`, `listing`, or `demand` preview. A preview is a draft only. The frontend requires the user to review/edit and explicitly confirm before calling `PUT /api/farmers/me`, `PUT /api/buyers/me`, `POST /api/products`, or `POST /api/demands`.
- Configure `GEMINI_API_KEY` and optional `GEMINI_MODEL` on the internal `ai-ml` service. The key is not sent to the browser or Express. If no key is configured or Gemini fails, the service returns safe fallback guidance and no preview.
- Contact and credential-like text is redacted before sending conversation text to Gemini. The assistant does not request credentials or perform marketplace actions itself.

## Weather and mandi intelligence
Both routes require an authenticated farmer or buyer JWT and are rate limited.

- `GET /api/intelligence/weather?location=Nashik` — resolves a manually entered location and returns current conditions when supported, up to seven forecast days, optional IMD district warnings, provider attribution and source update time. Open-Meteo is used unless an IMD bearer token is configured. Configure `IMD_API_TOKEN` only after IMD grants access/allowlisting. Weather forecasts are informational and are not crop-specific instructions.
- `GET /api/intelligence/mandi-prices?crop=Onion&state=Maharashtra&district=Nashik&market=Lasalgaon&fromDate=2026-11-25&toDate=2026-12-01&offerPrice=2100` — returns only records actually returned by the official AGMARKNET/OGD feed. Prices are ₹ per quintal. `offerPrice` is optional and must use the same unit. No result means no chart is shown.
- Configure `MANDI_API_KEY` and, if needed, `MANDI_RESOURCE_ID` in the server environment. The currently catalogued OGD resource may not expose an API; the endpoint returns a clear unavailable response when access is missing or the source is disabled. Responses use a short in-memory cache (30 minutes for weather, 20 minutes for mandi). No intelligence records are stored in PostgreSQL.

Other internal AI routes remain available to Docker services:
- `POST /assistant/review` — `{draft:{...}}` (legacy deterministic review contract).
- `POST /analytics/summary` — `{records:[...]}`.

## Important
The API is an MVP scaffold. Before production, add request throttling per account, ownership checks on all resource reads, audit logs, a refresh-token strategy, email verification, upload scanning, SMTP delivery configuration for reset links, and deployment monitoring. Do not expose password hashes or reset tokens in API responses.
