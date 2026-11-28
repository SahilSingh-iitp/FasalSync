# Database guide

The canonical initial schema is `database/migrations/001_initial_schema.sql`.

## Main entities
- `users`: shared identity with farmer/buyer/admin role.
- `products`: farmer-owned produce listings.
- `demand_orders`: buyer requests and remaining/accepted quantity.
- `fulfilment_offers`: farmer offers against a demand.
- `transactions`: accepted offer records.
- `reviews`: post-transaction ratings.

## Critical invariant
`accepted_quantity` must never exceed `requested_quantity`. The database has a CHECK constraint, and offer acceptance locks the demand row inside a transaction before incrementing accepted quantity. Use PostgreSQL for concurrent testing.

## Future migration work
Add audit/event tables, notification outbox, address/geospatial columns, payment ledger and logistics events only when the corresponding product requirements are confirmed.
