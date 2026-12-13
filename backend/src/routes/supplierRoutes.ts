import { Router } from 'express';
import auth, { requireRole, requireOwner } from '../middleware/auth';
import {
  listSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  listRestocks,
  createRestock,
} from '../controllers/supplierResellerController';

const router = Router();
router.use(auth);

router.get('/restocks', requireRole('Admin', 'SuperAdmin'), listRestocks);
router.post('/restocks', requireRole('Admin'), createRestock);
router.get('/', requireRole('Admin', 'SuperAdmin'), listSuppliers);
router.post('/', requireOwner(), createSupplier);
router.patch('/:id', requireOwner(), updateSupplier);
router.delete('/:id', requireOwner(), deleteSupplier);

export default router;

