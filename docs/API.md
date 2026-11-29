# API reference

Backend base URL: `http://localhost:4000`. JSON request/response bodies unless noted.

## Authentication
- `POST /api/auth/register` — `{fullName,email,password,role,phone?,location?,businessName?}`. Role: `farmer` or `buyer`.
- `POST /api/auth/login` — `{email,password}`. Returns `{user,token}`.
- Protected endpoints require `Authorization: Bearer <token>`.

## Farmer and products
- `GET /api/farmers/me` — current farmer profile.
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

- `DELETE /api/demands/:id` (owning buyer) — cancel an open or partially fulfilled demand.
- `POST /api/demands/:id/offers` (farmer) — `{offeredQuantity,pricePerUnit,productId?,message?}`.
- `GET /api/demands/:id/offers` (authenticated; tighten ownership/visibility policy before production).
- `POST /api/demands/offers/:offerId/accept` (buyer who owns demand) — accepts offer and creates transaction in a DB transaction.

## Transactions and integrations
- `GET /api/transactions/mine` — current user's transactions.
- `POST /api/orders` (buyer) — `{deliveryLocation,items:[{productId,quantity,pricePerUnit}]}`; validates current prices and reserves stock in a database transaction.
- `GET /api/orders/mine` — current buyer's orders or farmer's orders containing their listings.
- `PATCH /api/orders/items/:itemId/status` — farmers can set `{status:"confirmed"|"completed"}` for their own items; buyers can set `{status:"cancelled"}` for their own items before farmer confirmation.
- `POST /api/orders/items/:itemId/reviews` (owning buyer) — `{rating:1..5,comment?}`; only available after the item is completed and one review is allowed per buyer.
- `GET /api/logistics/status` — placeholder (501).
- Health: `GET /health`.

## AI service (port 8001)
- `POST /matching/` — `{demand:{...},farmers:[...]}`.
- `POST /assistant/review` — `{draft:{...}}`.
- `POST /demand-matching/` — `{demand:{...},farmers:[...]}`.
- `POST /analytics/summary` — `{records:[...]}`.

## Important
The API is an MVP scaffold. Before production, add request throttling per account, ownership checks on all resource reads, stronger validation, audit logs, refresh-token strategy, password reset, email verification, upload scanning and full integration tests. Do not expose password hashes in API responses.
