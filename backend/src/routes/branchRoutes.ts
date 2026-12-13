import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import auth, { optionalAuth, requireOwner } from '../middleware/auth';
import { listBranches, createBranch, updateBranch, deleteBranch } from '../controllers/branchController';

const router = Router();
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan, coba lagi sebentar' },
});

router.get('/', publicLimiter, optionalAuth, listBranches);
router.post('/', auth, requireOwner(), createBranch);
router.patch('/:id', auth, requireOwner(), updateBranch);
router.delete('/:id', auth, requireOwner(), deleteBranch);

export default router;

