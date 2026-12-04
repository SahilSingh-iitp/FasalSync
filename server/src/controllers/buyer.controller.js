import { query } from '../config/db.js';
import { z } from 'zod';
export async function buyerProfile(req,res,next) {
 try { const r=await query('SELECT id,full_name,email,phone,location,business_name,created_at FROM users WHERE id=$1 AND role=$2',[req.user.sub,'buyer']); if(!r.rows[0])return res.status(404).json({error:'Buyer not found'}); res.json(r.rows[0]); }
 catch(e){next(e);}
}

export async function updateBuyerProfile(req, res, next) {
 try {
  const input = z.object({
   location: z.string().trim().min(2).max(220),
   businessName: z.string().trim().max(180).optional(),
  }).strict().safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Enter a valid buyer location and business name.' });
  const result = await query(
   `UPDATE users SET location = $1, business_name = COALESCE($2, business_name)
    WHERE id = $3 AND role = 'buyer'
    RETURNING id, full_name, email, phone, location, business_name, created_at`,
   [input.data.location, input.data.businessName || null, req.user.sub],
  );
  if (!result.rows[0]) return res.status(404).json({ error: 'Buyer not found' });
  res.json(result.rows[0]);
 } catch (error) { next(error); }
}
