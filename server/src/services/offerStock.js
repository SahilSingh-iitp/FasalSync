import { convertQuantity, cropsCompatible, normalizeUnit } from '../utils/stockUnits.js';

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function sameGrade(first, second) {
  return String(first || 'standard').trim().toLocaleLowerCase()
    === String(second || 'standard').trim().toLocaleLowerCase();
}

export async function reserveOfferStock(client, demand, offer) {
  if (!offer.product_id) {
    throw httpError(409, 'This offer is not linked to a listing; ask the farmer to submit it again with a listing selected');
  }

  const productResult = await client.query(
    `SELECT * FROM products
     WHERE id = $1 AND farmer_id = $2 AND status = 'active'
       AND quantity > 0
       AND (available_until IS NULL OR available_until >= CURRENT_DATE)
     FOR UPDATE`,
    [offer.product_id, offer.farmer_id],
  );
  const product = productResult.rows[0];
  if (!product) throw httpError(409, 'The farmer listing is no longer available');
  if (!cropsCompatible(demand.crop, product.crop)) {
    throw httpError(409, 'The selected listing no longer matches this demand');
  }
  if (!sameGrade(demand.grade, product.grade)) {
    throw httpError(409, 'The selected listing grade no longer matches this demand');
  }
  if (demand.max_price_per_unit != null
      && Number(offer.price_per_unit) > Number(demand.max_price_per_unit)) {
    throw httpError(409, 'Offer price is above the buyer’s maximum price');
  }

  const reservationsResult = await client.query(
    `SELECT fo.product_id, fo.offered_quantity, d.unit
     FROM fulfilment_offers fo
     JOIN demand_orders d ON d.id = fo.demand_order_id
     JOIN transactions t ON t.offer_id = fo.id
     WHERE fo.farmer_id = $1 AND fo.status = 'accepted'
       AND fo.inventory_reserved_at IS NULL
       AND t.status IN ('confirmed', 'completed')`,
    [offer.farmer_id],
  );

  let legacyReserved = 0;
  let unsupportedLegacyReservation = false;
  for (const reservation of reservationsResult.rows) {
    if (reservation.product_id && reservation.product_id !== product.id) continue;
    const converted = convertQuantity(
      reservation.offered_quantity,
      reservation.unit,
      product.unit,
    );
    if (converted == null) {
      unsupportedLegacyReservation = true;
      break;
    }
    legacyReserved += converted;
  }

  const available = unsupportedLegacyReservation
    ? 0
    : Math.max(0, Number(product.quantity) - legacyReserved);
  const quantityToReserve = convertQuantity(
    offer.offered_quantity,
    demand.unit,
    product.unit,
  );
  if (quantityToReserve == null) {
    throw httpError(409, `Cannot convert ${normalizeUnit(demand.unit)} to ${normalizeUnit(product.unit)} for this listing`);
  }
  if (quantityToReserve > available) {
    throw httpError(409, `Only ${available} ${product.unit} are currently available in the selected listing`);
  }

  const updateResult = await client.query(
    `UPDATE products
     SET quantity = quantity - $1,
         status = CASE WHEN quantity - $1 <= 0 THEN 'sold_out' ELSE status END
     WHERE id = $2 AND farmer_id = $3 AND status = 'active'
       AND quantity - $1 >= 0
     RETURNING *`,
    [quantityToReserve, product.id, offer.farmer_id],
  );
  if (!updateResult.rows[0]) throw httpError(409, 'Listing stock changed; refresh and try again');
  return { product: updateResult.rows[0], quantityReserved: quantityToReserve };
}
