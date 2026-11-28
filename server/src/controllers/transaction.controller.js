import { Transaction } from '../models/Transaction.js';
export async function myTransactions(req,res,next) {
 try { res.json(await Transaction.listForUser(req.user.sub)); } catch(e){next(e);}
}
