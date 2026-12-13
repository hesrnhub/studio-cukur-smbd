import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import auth, { optionalAuth, requireRole } from '../middleware/auth';
import {
  listProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  createProductOrder,
  listProductOrders,
  exportProductOrders,
  updateProductOrderStatus,
} from '../controllers/productController';

const router = Router();

const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan, coba lagi sebentar' },
});

/**
 * @openapi
 * /api/v1/products:
 *   get:
 *     summary: Daftar katalog produk (Publik)
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: Daftar produk
 */
router.get('/', publicLimiter, optionalAuth, listProducts);

/**
 * @openapi
 * /api/v1/products/orders/export:
 *   get:
 *     summary: Export daftar pesanan produk untuk CSV (Admin, SuperAdmin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Daftar pesanan produk siap export CSV
 */
router.get('/orders/export', auth, requireRole('Admin', 'SuperAdmin'), exportProductOrders);

/**
 * @openapi
 * /api/v1/products/orders:
 *   get:
 *     summary: Rekap pesanan produk (Admin, SuperAdmin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Rekap pesanan produk
 */
router.get('/orders', auth, requireRole('Admin', 'SuperAdmin'), listProductOrders);

/**
 * @openapi
 * /api/v1/products/orders/export:
 *   get:
 *     summary: Export daftar pesanan produk untuk CSV (Admin, SuperAdmin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Daftar pesanan produk siap export CSV
 */
router.get('/orders/export', auth, requireRole('Admin', 'SuperAdmin'), exportProductOrders);

/**
 * @openapi
 * /api/v1/products/orders:
 *   post:
 *     summary: Buat pesanan produk (Customer)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Pesanan produk dibuat
 */
router.post('/orders', auth, requireRole('User'), createProductOrder);

/**
 * @openapi
 * /api/v1/products/orders/{id}/status:
 *   patch:
 *     summary: Ubah status pesanan produk (Admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Status pesanan diperbarui
 */
router.patch('/orders/:id/status', auth, requireRole('Admin'), updateProductOrderStatus);

/**
 * @openapi
 * /api/v1/products:
 *   post:
 *     summary: Tambah produk baru (Admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Produk ditambahkan
 */
router.post('/', auth, requireRole('Admin'), createProduct);

/**
 * @openapi
 * /api/v1/products/{id}:
 *   patch:
 *     summary: Perbarui produk (Admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Produk diperbarui
 */
router.patch('/:id', auth, requireRole('Admin'), updateProduct);

/**
 * @openapi
 * /api/v1/products/{id}:
 *   delete:
 *     summary: Hapus produk (Admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Produk dihapus
 */
router.delete('/:id', auth, requireRole('Admin'), deleteProduct);

export default router;
