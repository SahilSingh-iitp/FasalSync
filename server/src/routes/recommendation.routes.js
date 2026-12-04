import { Router } from 'express';
import {
  recommendDemandsForFarmer,
  recommendFarmersForBuyer,
  recommendProductsForBuyer,
} from '../controllers/recommendation.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { allowRoles } from '../middleware/roleCheck.middleware.js';

const router = Router();
router.get('/demands', requireAuth, allowRoles('farmer'), recommendDemandsForFarmer);
router.get('/farmers', requireAuth, allowRoles('buyer'), recommendFarmersForBuyer);
router.get('/products', requireAuth, allowRoles('buyer'), recommendProductsForBuyer);

export default router;
