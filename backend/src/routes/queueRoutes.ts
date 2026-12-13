import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import auth, { optionalAuth, requireRole, requireOwner } from '../middleware/auth';
import { getLive, getSlots, createQueue, cancelQueue } from '../controllers/queueController';
import {
  createManualQueue,
  updateQueueStatus,
  setOperational,
  listClosedDates,
  listUnfinished,
  getQueueRecap,
  exportQueues,
} from '../controllers/queueAdminController';

const router = Router();

// Halaman live akan dipanggil berulang (polling), jadi batasnya longgar
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan, coba lagi sebentar' },
});

// Maksimal 30 percobaan ambil antrean per 15 menit per IP
const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak percobaan, coba lagi nanti' },
});

/**
 * @openapi
 * /api/v1/queues/live:
 *   get:
 *     summary: Lihat antrean live (publik)
 *     description: >
 *       Tanpa token hanya nama depan yang tampil. Dengan token customer, antrean miliknya ditandai
 *       is_mine dan memiliki id. Dengan token Admin atau SuperAdmin, semua data lengkap.
 *     tags: [Queues]
 *     parameters:
 *       - in: query
 *         name: tanggal
 *         description: Format YYYY-MM-DD, kosong berarti hari ini
 *         schema: { type: string, example: "2026-11-18" }
 *     responses:
 *       200:
 *         description: Daftar antrean pada tanggal tersebut
 *       400:
 *         description: Format tanggal salah
 */
router.get('/live', publicLimiter, optionalAuth, getLive);

/**
 * @openapi
 * /api/v1/queues/slots:
 *   get:
 *     summary: Daftar blok waktu beserta statusnya (publik)
 *     description: >
 *       Status blok: tersedia, terisi, terlewat, ditutup, belum_dibuka. Untuk customer, blok terlewat
 *       bila mulainya kurang dari 15 menit lagi. Untuk Admin, bila blok sudah selesai.
 *     tags: [Queues]
 *     parameters:
 *       - in: query
 *         name: tanggal
 *         description: Format YYYY-MM-DD, kosong berarti hari ini
 *         schema: { type: string, example: "2026-11-18" }
 *     responses:
 *       200:
 *         description: Daftar blok pada tanggal tersebut
 *       400:
 *         description: Format tanggal salah
 */
router.get('/slots', publicLimiter, optionalAuth, getSlots);

/**
 * @openapi
 * /api/v1/queues:
 *   post:
 *     summary: Ambil antrean berdasarkan blok waktu (Customer)
 *     description: >
 *       Satu blok untuk satu orang, maksimal satu antrean per hari. Treatment lebih dari 45 menit
 *       harus dipesankan admin.
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [treatment_id, tanggal, blok]
 *             properties:
 *               treatment_id:
 *                 type: string
 *                 format: uuid
 *               tanggal:
 *                 type: string
 *                 example: "2026-11-19"
 *               blok:
 *                 type: integer
 *                 example: 3
 *     responses:
 *       201:
 *         description: Antrean berhasil diambil
 *       400:
 *         description: Input tidak valid, tanggal di luar jadwal, atau blok tidak valid
 *       401:
 *         description: Belum login
 *       403:
 *         description: Bukan customer
 *       404:
 *         description: Treatment tidak ditemukan atau tidak aktif
 *       409:
 *         description: Blok terisi atau terlewat, tanggal tutup, sudah punya antrean hari itu, atau perlu konsultasi
 */
router.post('/', bookingLimiter, auth, requireRole('User'), createQueue);

/**
 * @openapi
 * /api/v1/queues/{id}:
 *   delete:
 *     summary: Batalkan antrean sendiri (Customer)
 *     description: Hanya antrean berstatus Menunggu dan sebelum blok waktunya dimulai. Baris tidak dihapus, statusnya menjadi Batal.
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Antrean dibatalkan
 *       404:
 *         description: Antrean tidak ditemukan
 *       409:
 *         description: Status bukan Menunggu, atau blok sudah dimulai
 */
router.delete('/:id', auth, requireRole('User'), cancelQueue);

/**
 * @openapi
 * /api/v1/queues/manual:
 *   post:
 *     summary: Input antrean manual / walk-in (Admin)
 *     description: >
 *       Isi customer_id (akun yang sudah ada) ATAU nama (walk-in tanpa akun), tidak keduanya. Jumlah blok
 *       mengikuti durasi treatment (maksimal 4 blok berurutan). Admin boleh memilih blok yang sedang
 *       berjalan, dan tanggal sampai akhir minggu depan.
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tanggal, blok, treatment_id]
 *             properties:
 *               tanggal: { type: string, example: "2026-11-19" }
 *               blok: { type: integer, example: 2 }
 *               treatment_id: { type: string, format: uuid }
 *               nama: { type: string, example: "Pak Hendra" }
 *               no_whatsapp: { type: string, example: "081234567890" }
 *               customer_id: { type: string, format: uuid }
 *     responses:
 *       201:
 *         description: Antrean manual dibuat
 *       400:
 *         description: Input tidak valid
 *       403:
 *         description: Bukan Admin
 *       404:
 *         description: Treatment atau akun customer tidak ditemukan
 *       409:
 *         description: Blok terisi atau sudah selesai, tanggal tutup, atau customer sudah punya antrean hari itu
 */
router.post('/manual', auth, requireRole('Admin'), createManualQueue);

/**
 * @openapi
 * /api/v1/queues/operational:
 *   get:
 *     summary: Daftar tanggal yang ditutup (Admin, SuperAdmin)
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: dari
 *         description: Format YYYY-MM-DD, kosong berarti mulai hari ini
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Daftar tanggal tutup
 */
router.get('/operational', auth, requireRole('Admin', 'SuperAdmin'), listClosedDates);

/**
 * @openapi
 * /api/v1/queues/operational:
 *   post:
 *     summary: Tutup atau buka kembali penerimaan antrean pada satu tanggal (Admin, SuperAdmin)
 *     description: >
 *       Buka dan tutup harian berjalan otomatis (hari kerja, jam operasional). Endpoint ini hanya untuk
 *       pengecualian: tanggal merah, cuti bersama, atau penutupan mendadak. Saat menutup, booking yang
 *       sudah ada TIDAK dibatalkan, dan daftar customer yang terdampak dikembalikan agar admin bisa
 *       menghubungi mereka.
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tanggal, buka]
 *             properties:
 *               tanggal: { type: string, example: "2026-11-24" }
 *               buka: { type: boolean, example: false }
 *               jenis: { type: string, enum: ["Libur Nasional", "Cuti Bersama", "Manual"], example: "Manual" }
 *               keterangan: { type: string, example: "Pemilik sakit" }
 *     responses:
 *       200:
 *         description: Tanggal ditutup atau dibuka kembali
 *       400:
 *         description: Input tidak valid, atau tanggal yang sudah lewat ditutup
 *       403:
 *         description: Bukan Admin atau SuperAdmin
 */
router.post('/operational', auth, requireOwner(), setOperational);

/**
 * @openapi
 * /api/v1/queues/unfinished:
 *   get:
 *     summary: Antrean tanggal lalu yang belum diselesaikan (Admin, SuperAdmin)
 *     description: Antrean berstatus Menunggu, Dipanggil, atau Dilayani dari tanggal sebelum hari ini. Tidak dibatalkan otomatis; admin menyelesaikan atau membatalkannya lewat PATCH status.
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Daftar antrean tertinggal
 */
router.get('/unfinished', auth, requireRole('Admin', 'SuperAdmin'), listUnfinished);

/**
 * @openapi
 * /api/v1/queues/recap:
 *   get:
 *     summary: Rekap antrean selesai & omset (Admin, SuperAdmin)
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: tanggal
 *         schema: { type: string, format: date, example: "2026-12-07" }
 *       - in: query
 *         name: days
 *         schema: { type: integer, enum: [1, 7, 30], default: 1 }
 *     responses:
 *       200:
 *         description: Daftar antrean selesai
 */
router.get('/recap', auth, requireRole('Admin', 'SuperAdmin'), getQueueRecap);

/**
 * @openapi
 * /api/v1/queues/export:
 *   get:
 *     summary: Export daftar antrean berdasarkan rentang tanggal (Admin)
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: dari
 *         required: true
 *         schema: { type: string, format: date, example: "2026-12-01" }
 *       - in: query
 *         name: sampai
 *         required: true
 *         schema: { type: string, format: date, example: "2026-12-07" }
 *     responses:
 *       200:
 *         description: Data antrean siap export CSV
 *       400:
 *         description: Format atau rentang tanggal tidak valid
 */
router.get('/export', auth, requireRole('Admin', 'SuperAdmin'), exportQueues);

/**
 * @openapi
 * /api/v1/queues/{id}/status:
 *   patch:
 *     summary: Ubah status antrean (Admin, SuperAdmin)
 *     description: >
 *       panggil (Menunggu ke Dipanggil), konfirmasi (Dipanggil ke Dilayani), selesai (Dilayani ke Selesai),
 *       skip (pindah ke belakang antrean hari itu), batal. Panggil dan skip hanya untuk antrean hari ini,
 *       dan hanya satu antrean boleh berstatus Dilayani pada satu waktu.
 *     tags: [Queues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [aksi]
 *             properties:
 *               aksi:
 *                 type: string
 *                 enum: [panggil, konfirmasi, selesai, skip, batal]
 *                 example: panggil
 *     responses:
 *       200:
 *         description: Status diubah
 *       400:
 *         description: Aksi atau ID tidak valid
 *       403:
 *         description: Bukan Admin atau SuperAdmin
 *       404:
 *         description: Antrean tidak ditemukan
 *       409:
 *         description: Aksi tidak sesuai status, bukan antrean hari ini, atau masih ada yang dilayani
 */
router.patch('/:id/status', auth, requireRole('Admin'), updateQueueStatus);

export default router;