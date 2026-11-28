import { z } from 'zod';
import { Product } from '../models/Product.js';
const schema = z.object({
  crop:z.string().min(1).max(120), description:z.string().optional(),
  quantity:z.coerce.number().positive(), unit:z.string().default('kg'),
  grade:z.string().default('standard'), location:z.string().min(1),
  pricePerUnit:z.coerce.number().nonnegative(), availableUntil:z.string().optional()
});
export async function createProduct(req,res,next) {
  try { const d=schema.parse(req.body); res.status(201).json(await Product.create({...d,farmerId:req.user.sub})); }
  catch(e){next(e);}
}
export async function listProducts(req,res,next) {
  try { res.json(await Product.list({crop:req.query.crop})); } catch(e){next(e);}
}
