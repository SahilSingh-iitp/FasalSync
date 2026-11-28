import { query } from '../config/db.js';
export async function buyerProfile(req,res,next) {
 try { const r=await query('SELECT id,full_name,email,phone,location,business_name,created_at FROM users WHERE id=$1 AND role=$2',[req.user.sub,'buyer']); if(!r.rows[0])return res.status(404).json({error:'Buyer not found'}); res.json(r.rows[0]); }
 catch(e){next(e);}
}
