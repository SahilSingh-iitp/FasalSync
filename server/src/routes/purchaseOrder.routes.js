import { Router } from 'express';
import { allowRoles } from '../middleware/roleCheck.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import {
  createPurchaseOrder,
  listMyPurchaseOrders,
  updatePurchaseOrderItemStatus,
  updatePurchaseDeliveryStatus,
} from '../controllers/purchaseOrder.controller.js';
import { createPurchaseItemReview } from '../controllers/review.controller.js';

const router = Router();

router.post('/', requireAuth, allowRoles('buyer'), createPurchaseOrder);
router.get('/mine', requireAuth, allowRoles('buyer', 'farmer'), listMyPurchaseOrders);
router.patch('/items/:itemId/status', requireAuth, allowRoles('farmer', 'buyer'), updatePurchaseOrderItemStatus);
router.patch('/items/:itemId/delivery', requireAuth, allowRoles('farmer'), updatePurchaseDeliveryStatus);
router.post('/items/:itemId/reviews', requireAuth, allowRoles('buyer'), createPurchaseItemReview);

export default router;
