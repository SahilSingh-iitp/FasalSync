import { z } from 'zod';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { availableQuantity, Product, unreservedOfferJoins } from '../models/Product.js';

const filterSchema = z.object({
  crop: z.string().trim().max(120).optional(),
  unit: z.enum(['kg', 'quintal', 'tonne']).optional(),
  grade: z.string().trim().max(60).optional(),
  location: z.string().trim().max(220).optional(),
  quantity: z.coerce.number().positive().max(1_000_000).optional(),
  maxPrice: z.coerce.number().nonnegative().max(1_000_000_000).optional(),
  requiredBy: z.string().date().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export async function requestMatching(path, payload, serviceUrl = env.aiServiceUrl) {
  let response;
  try {
    response = await fetch(`${serviceUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.cause?.code === 'ECONNREFUSED') {
      throw httpError(503, 'Recommendations are temporarily unavailable');
    }
    throw error;
  }
  if (!response.ok) throw httpError(502, 'Recommendation service could not process this request');
  return response.json();
}

async function loadCurrentListings(limit = 500) {
  const { rows } = await query(
    `SELECT p.*, u.full_name AS farmer_name, u.location AS farmer_location,
            ${availableQuantity} AS available_quantity
     FROM products p
     JOIN users u ON u.id = p.farmer_id
     ${unreservedOfferJoins}
     WHERE p.status = 'active' AND p.quantity > 0
       AND ${availableQuantity} > 0
       AND (p.available_until IS NULL OR p.available_until >= CURRENT_DATE)
     ORDER BY p.created_at DESC
     LIMIT $1`,
    [limit],
  );
  return rows;
}

export async function recommendDemandsForFarmer(req, res, next) {
  try {
    const [products, demandsResult] = await Promise.all([
      Product.listAvailableForFarmer(req.user.sub),
      query(
        `SELECT * FROM demand_orders
         WHERE status IN ('open', 'partially_fulfilled')
         ORDER BY created_at DESC LIMIT 100`,
      ),
    ]);
    const activeProducts = products.filter(
      (product) => product.status === 'active' && Number(product.available_quantity) > 0,
    );
    if (activeProducts.length === 0 || demandsResult.rows.length === 0) return res.json([]);

    res.json(await requestMatching('/matching/farmer/demands', {
      demands: demandsResult.rows,
      products: activeProducts,
    }));
  } catch (error) {
    next(error);
  }
}

export async function recommendFarmersForBuyer(req, res, next) {
  try {
    const demandsResult = await query(
      `SELECT * FROM demand_orders
       WHERE buyer_id = $1 AND status IN ('open', 'partially_fulfilled')
       ORDER BY created_at DESC LIMIT 100`,
      [req.user.sub],
    );
    if (demandsResult.rows.length === 0) return res.json([]);

    const products = await loadCurrentListings();
    if (products.length === 0) return res.json([]);

    res.json(await requestMatching('/matching/buyer/farmers', {
      demands: demandsResult.rows,
      products,
    }));
  } catch (error) {
    next(error);
  }
}

export async function recommendProductsForBuyer(req, res, next) {
  try {
    const filters = filterSchema.parse(req.query);
    const hasFilters = Boolean(filters.crop || filters.unit || filters.grade || filters.location
      || filters.quantity || filters.maxPrice != null || filters.requiredBy);

    let demands = [];
    if (!hasFilters) {
      const result = await query(
        `SELECT * FROM demand_orders
         WHERE buyer_id = $1 AND status IN ('open', 'partially_fulfilled')
         ORDER BY created_at DESC LIMIT 100`,
        [req.user.sub],
      );
      demands = result.rows;
      if (demands.length === 0) return res.json([]);
    }

    const products = await loadCurrentListings();
    if (products.length === 0) return res.json([]);

    const preferences = hasFilters ? {
      ...(filters.crop ? { crop: filters.crop } : {}),
      ...(filters.unit ? { unit: filters.unit } : {}),
      ...(filters.grade ? { grade: filters.grade } : {}),
      ...(filters.location ? { location: filters.location, preferred_locations: [filters.location] } : {}),
      ...(filters.quantity ? { requested_quantity: filters.quantity } : {}),
      ...(filters.maxPrice != null ? { max_price_per_unit: filters.maxPrice } : {}),
      ...(filters.requiredBy ? { required_by: filters.requiredBy } : {}),
      allow_partial: true,
    } : null;

    const results = await requestMatching('/matching/buyer/products', {
      demands,
      preferences,
      products,
      limit: filters.limit,
    });
    res.json(results);
  } catch (error) {
    next(error);
  }
}
