import {Router} from 'express'; import {buyerProfile} from '../controllers/buyer.controller.js'; import {requireAuth} from '../middleware/auth.middleware.js'; import {allowRoles} from '../middleware/roleCheck.middleware.js';
const r=Router(); r.get('/me',requireAuth,allowRoles('buyer'),buyerProfile); export default r;
