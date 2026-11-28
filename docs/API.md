# API reference

Backend base URL: `http://localhost:4000`. JSON request/response bodies unless noted.

## Authentication
- `POST /api/auth/register` — `{fullName,email,password,role,phone?,location?,businessName?}`. Role: `farmer` or `buyer`.
- `POST /api/auth/login` — `{email,password}`. Returns `{user,token}`.
- Protected endpoints require `Authorization: Bearer <token>`.

## Farmer and products
- `GET /api/farmers/me` — current farmer profile.
- `GET /api/products?crop=tomato` — active listings.
- `POST /api/products` (farmer) — `{crop,description?,quantity,unit,grade,location,pricePerUnit,availableUntil?}`.

## Buyer demands and offers
- `GET /api/demands` — open/partially fulfilled demands.
- `POST /api/demands` (buyer) — `{crop,requestedQuantity,unit,grade,deliveryLocation,maxPricePerUnit?,requiredBy?,allowPartial}`.
- `POST /api/demands/:id/offers` (farmer) — `{offeredQuantity,pricePerUnit,productId?,message?}`.
- `GET /api/demands/:id/offers` (authenticated; tighten ownership/visibility policy before production).
- `POST /api/demands/offers/:offerId/accept` (buyer who owns demand) — accepts offer and creates transaction in a DB transaction.

## Transactions and integrations
- `GET /api/transactions/mine` — current user's transactions.
- `GET /api/logistics/status` — placeholder (501).
- Health: `GET /health`.

## AI service (port 8001)
- `POST /matching/` — `{demand:{...},farmers:[...]}`.
- `POST /assistant/review` — `{draft:{...}}`.
- `POST /demand-matching/` — `{demand:{...},farmers:[...]}`.
- `POST /analytics/summary` — `{records:[...]}`.

## Important
The API is an MVP scaffold. Before production, add request throttling per account, ownership checks on all resource reads, stronger validation, audit logs, refresh-token strategy, password reset, email verification, upload scanning and full integration tests. Do not expose password hashes in API responses.
