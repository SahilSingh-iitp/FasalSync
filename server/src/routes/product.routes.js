import {Router} from 'express'; import {createProduct,listProducts} from '../controllers/product.controller.js';
import {requireAuth} from '../middleware/auth.middleware.js'; import {allowRoles} from '../middleware/roleCheck.middleware.js';
const r=Router(); r.get('/',listProducts); r.post('/',requireAuth,allowRoles('farmer'),createProduct); export default r;
