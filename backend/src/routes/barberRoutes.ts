import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import auth, { optionalAuth, requireOwner } from '../middleware/auth';
import { listBarbers, createBarber, updateBarber, deleteBarber } from '../controllers/barberController';

const router = Router();
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan, coba lagi sebentar' },
});

router.get('/', publicLimiter, optionalAuth, listBarbers);
router.post('/', auth, requireOwner(), createBarber);
router.patch('/:id', auth, requireOwner(), updateBarber);
router.delete('/:id', auth, requireOwner(), deleteBarber);

export default router;

