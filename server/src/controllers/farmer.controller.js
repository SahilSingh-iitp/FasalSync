import { query } from '../config/db.js';
export async function farmerProfile(req,res,next) {
 try { const r=await query('SELECT id,full_name,email,phone,location,is_verified,created_at FROM users WHERE id=$1 AND role=$2',[req.user.sub,'farmer']); if(!r.rows[0])return res.status(404).json({error:'Farmer not found'}); res.json(r.rows[0]); }
 catch(e){next(e);}
}
