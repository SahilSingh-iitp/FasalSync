# Testing checklist

## Manual MVP journey
1. Register a farmer and a buyer with different email addresses.
2. Sign in as farmer; create a produce listing.
3. Sign in as buyer; create a demand using `POST /api/demands`.
4. Sign in as farmer; submit one or more offers.
5. Sign in as buyer; accept offers until demand is fulfilled.
6. Confirm `accepted_quantity` never exceeds requested quantity and transaction records exist.

## Required edge cases
- Buyer cannot create farmer listing.
- Farmer cannot create buyer demand.
- User cannot accept an offer for another buyer's demand.
- Offer greater than remaining quantity is rejected.
- Duplicate acceptance is rejected.
- Concurrent acceptance cannot over-allocate demand.
- Incompatible crop/unit/grade is filtered by matching.
- Empty analytics input returns a safe empty result.
