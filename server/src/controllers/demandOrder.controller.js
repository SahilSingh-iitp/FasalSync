import { z } from 'zod';
import { query, pool } from '../config/db.js';
import { DemandOrder } from '../models/DemandOrder.js';
import { FulfilmentOffer } from '../models/FulfilmentOffer.js';

const demandSchema=z.object({
 crop:z.string().min(1),requestedQuantity:z.coerce.number().positive(),unit:z.string().default('kg'),
 grade:z.string().default('standard'),deliveryLocation:z.string().min(1),
 maxPricePerUnit:z.coerce.number().nonnegative().optional(),requiredBy:z.string().optional(),allowPartial:z.boolean().default(true)
});
export async function createDemand(req,res,next) {
 try { res.status(201).json(await DemandOrder.create({...demandSchema.parse(req.body),buyerId:req.user.sub})); }
 catch(e){next(e);}
}
export async function listDemands(req,res,next) {
 try { res.json(await DemandOrder.list()); } catch(e){next(e);}
}
export async function createOffer(req,res,next) {
 try {
  const d=z.object({offeredQuantity:z.coerce.number().positive(),pricePerUnit:z.coerce.number().nonnegative(),productId:z.string().uuid().optional(),message:z.string().optional()}).parse(req.body);
  const demandResult=await query("SELECT * FROM demand_orders WHERE id=$1 AND status IN ('open','partially_fulfilled')",[req.params.id]);
  const demand=demandResult.rows[0];
  if(!demand) return res.status(404).json({error:'Open demand not found'});
  if(d.unit && d.unit!==demand.unit) return res.status(400).json({error:'Unit mismatch'});
  const remaining=Number(demand.requested_quantity)-Number(demand.accepted_quantity);
  if(d.offeredQuantity>remaining) return res.status(400).json({error:'Offer exceeds remaining requested quantity'});
  if(!demand.allow_partial && d.offeredQuantity!==remaining) return res.status(400).json({error:'Partial fulfilment is disabled'});
  res.status(201).json(await FulfilmentOffer.create({...d,demandOrderId:demand.id,farmerId:req.user.sub}));
 } catch(e){next(e);}
}
export async function listOffers(req,res,next) {
 try {
  const demand=await query('SELECT buyer_id FROM demand_orders WHERE id=$1',[req.params.id]);
  if(!demand.rows[0]) return res.status(404).json({error:'Demand not found'});
  const offers=await FulfilmentOffer.listForDemand(req.params.id);
  res.json(offers);
 } catch(e){next(e);}
}
export async function acceptOffer(req,res,next) {
 const client=await pool.connect();
 try {
  await client.query('BEGIN');
  const offerR=await client.query('SELECT * FROM fulfilment_offers WHERE id=$1 FOR UPDATE',[req.params.offerId]);
  const offer=offerR.rows[0];
  if(!offer){await client.query('ROLLBACK');return res.status(404).json({error:'Offer not found'});}
  const demandR=await client.query('SELECT * FROM demand_orders WHERE id=$1 FOR UPDATE',[offer.demand_order_id]);
  const demand=demandR.rows[0];
  if(demand.buyer_id!==req.user.sub){await client.query('ROLLBACK');return res.status(403).json({error:'Not your demand request'});}
  if(offer.status!=='pending'||!['open','partially_fulfilled'].includes(demand.status)){await client.query('ROLLBACK');return res.status(409).json({error:'Offer or demand is no longer open'});}
  const remaining=Number(demand.requested_quantity)-Number(demand.accepted_quantity);
  const qty=Number(offer.offered_quantity);
  if(qty>remaining){await client.query('ROLLBACK');return res.status(409).json({error:'Insufficient remaining quantity'});}
  const accepted=Number(demand.accepted_quantity)+qty;
  const status=accepted>=Number(demand.requested_quantity)?'fulfilled':'partially_fulfilled';
  await client.query('UPDATE demand_orders SET accepted_quantity=$1,status=$2 WHERE id=$3',[accepted,status,demand.id]);
  await client.query("UPDATE fulfilment_offers SET status='accepted' WHERE id=$1",[offer.id]);
  const tx=await client.query(
   `INSERT INTO transactions(demand_order_id,offer_id,buyer_id,farmer_id,quantity,price_per_unit)
    VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
   [demand.id,offer.id,demand.buyer_id,offer.farmer_id,qty,offer.price_per_unit]
  );
  await client.query('COMMIT');
  res.json({offer:{...offer,status:'accepted'},transaction:tx.rows[0],demand:{...demand,accepted_quantity:accepted,status}});
 } catch(e){await client.query('ROLLBACK');next(e);}
 finally{client.release();}
}
