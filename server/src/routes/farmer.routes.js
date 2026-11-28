import {Router} from 'express'; import {farmerProfile} from '../controllers/farmer.controller.js'; import {requireAuth} from '../middleware/auth.middleware.js'; import {allowRoles} from '../middleware/roleCheck.middleware.js';
const r=Router(); r.get('/me',requireAuth,allowRoles('farmer'),farmerProfile); export default r;
