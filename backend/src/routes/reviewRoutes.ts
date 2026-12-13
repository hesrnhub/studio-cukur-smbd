import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import auth, { optionalAuth, requireRole } from '../middleware/auth';
import { listReviews, createReview, replyReview } from '../controllers/reviewController';

const router = Router();
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan, coba lagi sebentar' },
});

router.get('/', publicLimiter, optionalAuth, listReviews);
router.post('/', auth, requireRole('User'), createReview);
router.patch('/:id/reply', auth, requireRole('Admin'), replyReview);

export default router;

