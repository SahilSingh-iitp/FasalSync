import { Router } from 'express';
import {
  acceptOffer,
  cancelDemand,
  createDemand,
  createOffer,
  listDemands,
  listMyDemands,
  listOffers,
} from '../controllers/demandOrder.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { allowRoles } from '../middleware/roleCheck.middleware.js';

const router = Router();

router.get('/', listDemands);
router.post('/', requireAuth, allowRoles('buyer'), createDemand);
router.get('/mine', requireAuth, allowRoles('buyer'), listMyDemands);
router.delete('/:id', requireAuth, allowRoles('buyer'), cancelDemand);

router.post(
  '/:id/offers',
  requireAuth,
  allowRoles('farmer'),
  createOffer,
);
router.get(
  '/:id/offers',
  requireAuth,
  allowRoles('buyer'),
  listOffers,
);

router.post(
  '/offers/:offerId/accept',
  requireAuth,
  allowRoles('buyer'),
  acceptOffer,
);

export default router;