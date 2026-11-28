import {Router} from 'express'; import {myTransactions} from '../controllers/transaction.controller.js'; import {requireAuth} from '../middleware/auth.middleware.js';
const r=Router(); r.get('/mine',requireAuth,myTransactions); export default r;
