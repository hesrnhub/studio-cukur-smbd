import { Router } from 'express';
import auth, { requireRole } from '../middleware/auth';
import {
  listResellers,
  createReseller,
  updateReseller,
  deleteReseller,
  listResellerOrders,
  createResellerOrder,
  updateResellerOrderStatus,
} from '../controllers/supplierResellerController';

const router = Router();
router.use(auth);

router.get('/orders', requireRole('Admin', 'SuperAdmin'), listResellerOrders);
router.post('/orders', requireRole('Admin'), createResellerOrder);
router.patch('/orders/:id/status', requireRole('Admin'), updateResellerOrderStatus);
router.get('/', requireRole('Admin', 'SuperAdmin'), listResellers);
router.post('/', requireRole('Admin'), createReseller);
router.patch('/:id', requireRole('Admin'), updateReseller);
router.delete('/:id', requireRole('Admin'), deleteReseller);

export default router;

