import { z } from 'zod';
import { Review } from '../models/Review.js';

export async function createPurchaseItemReview(req, res, next) {
  try {
    const data = z.object({
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().max(1000).optional(),
    }).parse(req.body);
    const review = await Review.createForPurchaseItem({
      ...data,
      itemId: req.params.itemId,
      reviewerId: req.user.sub,
    });
    res.status(201).json(review);
  } catch (error) {
    next(error);
  }
}
