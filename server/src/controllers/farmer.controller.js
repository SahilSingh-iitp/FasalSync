import { query } from '../config/db.js';
import { z } from 'zod';
export async function farmerProfile(req,res,next) {
 try { const r=await query('SELECT id,full_name,email,phone,location,is_verified,created_at FROM users WHERE id=$1 AND role=$2',[req.user.sub,'farmer']); if(!r.rows[0])return res.status(404).json({error:'Farmer not found'}); res.json(r.rows[0]); }
 catch(e){next(e);}
}

export async function updateFarmerProfile(req, res, next) {
 try {
  const input = z.object({ location: z.string().trim().min(2).max(220) }).strict().safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Enter a valid farm location.' });
  const result = await query(
   `UPDATE users SET location = $1 WHERE id = $2 AND role = 'farmer'
    RETURNING id, full_name, email, phone, location, is_verified, created_at`,
   [input.data.location, req.user.sub],
  );
  if (!result.rows[0]) return res.status(404).json({ error: 'Farmer not found' });
  res.json(result.rows[0]);
 } catch (error) { next(error); }
}
