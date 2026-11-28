import {Router} from 'express'; import {requireAuth} from '../middleware/auth.middleware.js';
const r=Router(); r.get('/status',requireAuth,(req,res)=>res.status(501).json({message:'Logistics integration is planned, not enabled'})); export default r;
