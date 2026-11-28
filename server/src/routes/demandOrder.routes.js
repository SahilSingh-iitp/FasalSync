import {Router} from 'express'; import {createDemand,listDemands,createOffer,listOffers,acceptOffer} from '../controllers/demandOrder.controller.js';
import {requireAuth} from '../middleware/auth.middleware.js'; import {allowRoles} from '../middleware/roleCheck.middleware.js';
const r=Router(); r.get('/',listDemands); r.post('/',requireAuth,allowRoles('buyer'),createDemand);
r.post('/:id/offers',requireAuth,allowRoles('farmer'),createOffer); r.get('/:id/offers',requireAuth,listOffers);
r.post('/offers/:offerId/accept',requireAuth,allowRoles('buyer'),acceptOffer); export default r;
