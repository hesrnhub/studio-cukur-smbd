import { z } from 'zod';
import { normalizePhone } from './authSchema';

const phoneOptional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? normalizePhone(v) : ''))
  .refine((v) => !v || /^628\d{8,12}$/.test(v), 'Nomor WhatsApp tidak valid (contoh: 081234567890)');

export const idParamSchema = z.object({ id: z.string().uuid('ID tidak valid') });

export const createSupplierSchema = z.object({
  nama_supplier: z.string().trim().min(2, 'Nama supplier minimal 2 karakter').max(120),
  kategori: z.enum(['produk', 'inventaris'], 'Kategori supplier harus produk atau inventaris').default('produk'),
  kontak_pic: z.string().trim().max(100).default(''),
  no_whatsapp: phoneOptional,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => v || '')
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Format email tidak valid'),
  alamat: z.string().trim().max(500).default(''),
  catatan: z.string().trim().max(500).default(''),
});

export const updateSupplierSchema = createSupplierSchema.partial().extend({
  is_active: z.boolean().optional(),
});

export const createRestockSchema = z
  .object({
    supplier_id: z.string().uuid('Pilih supplier yang valid'),
    product_id: z.string().uuid('Pilih produk yang valid').optional(),
    inventaris_id: z.string().uuid('Pilih barang inventaris yang valid').optional(),
    qty: z.coerce.number().int('Jumlah harus bilangan bulat').min(1, 'Jumlah minimal 1').max(10000),
    harga_beli_satuan: z.coerce.number().int('Harga beli harus bilangan bulat').min(0, 'Harga beli minimal 0').max(100000000),
    catatan: z.string().trim().max(500).default(''),
  })
  .refine((d) => Boolean(d.product_id) || Boolean(d.inventaris_id), {
    message: 'Pilih produk atau barang inventaris yang direstok',
  });

export const createResellerSchema = z.object({
  nama_reseller: z.string().trim().min(2, 'Nama reseller minimal 2 karakter').max(120),
  nama_toko: z.string().trim().max(120).default(''),
  no_whatsapp: phoneOptional,
  kota: z.string().trim().max(80).default(''),
  diskon_persen: z.coerce.number().int('Diskon harus bilangan bulat').min(0).max(90).default(10),
});

export const updateResellerSchema = createResellerSchema.partial().extend({
  is_active: z.boolean().optional(),
});

export const createResellerOrderSchema = z.object({
  reseller_id: z.string().uuid('Pilih reseller yang valid'),
  product_id: z.string().uuid('Pilih produk yang valid'),
  qty: z.coerce.number().int('Jumlah harus bilangan bulat').min(1, 'Jumlah minimal 1').max(10000),
  harga_satuan: z.coerce.number().int().min(0).max(100000000).optional(),
  catatan: z.string().trim().max(500).default(''),
});

export const updateResellerOrderStatusSchema = z.object({
  status: z.enum(['pending', 'selesai', 'dibatalkan']),
});

