import { z } from 'zod';
import { Product } from '../models/Product.js';
const schema = z.object({
  crop:z.string().min(1).max(120), description:z.string().optional(),
  quantity:z.coerce.number().positive(), unit:z.string().default('kg'),
  grade:z.string().default('standard'), location:z.string().min(1),
  pricePerUnit:z.coerce.number().nonnegative(), availableUntil:z.string().optional(),
  imageUrl:z.union([z.string().url().max(2048), z.literal('')]).optional()
});
const statusSchema = z.object({ status: z.enum(['active', 'paused']) });
export async function createProduct(req,res,next) {
  try { const d=schema.parse(req.body); res.status(201).json(await Product.create({...d,farmerId:req.user.sub})); }
  catch(e){next(e);}
}
export async function listProducts(req,res,next) {
  try { res.json(await Product.list({crop:req.query.crop})); } catch(e){next(e);}
}

export async function getProduct(req, res, next) {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const product = await Product.findActiveById(id);
    if (!product) return res.status(404).json({ error: 'Produce listing not found' });
    res.json(product);
  } catch (e) { next(e); }
}

export async function listMyProducts(req, res, next) {
  try { res.json(await Product.listForFarmer(req.user.sub)); }
  catch (e) { next(e); }
}

export async function updateProduct(req, res, next) {
  try {
    const data = schema.parse(req.body);
    const product = await Product.update(req.params.id, req.user.sub, data);
    if (!product) return res.status(404).json({ error: 'Listing not found' });
    res.json(product);
  } catch (e) { next(e); }
}

export async function updateProductStatus(req, res, next) {
  try {
    const { status } = statusSchema.parse(req.body);
    const product = await Product.setStatus(req.params.id, req.user.sub, status);
    if (!product) return res.status(404).json({ error: 'Listing not found' });
    res.json(product);
  } catch (e) { next(e); }
}
