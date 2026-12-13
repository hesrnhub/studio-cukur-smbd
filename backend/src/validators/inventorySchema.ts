import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.string().uuid('ID inventaris tidak valid'),
});

export const kondisiEnum = z.enum(['Baik', 'Rusak', 'Perlu Ganti'], {
  message: 'Kondisi harus Baik, Rusak, atau Perlu Ganti',
});

export const listInventoryQuerySchema = z.object({
  kategori: z.string().trim().max(255).optional(),
  kondisi: z.enum(['Baik', 'Rusak', 'Perlu Ganti', 'all']).optional(),
  search: z.string().trim().max(100).optional(),
});

const namaBarang = z
  .string('Nama barang wajib diisi')
  .trim()
  .min(2, 'Nama barang minimal 2 karakter')
  .max(100, 'Nama barang maksimal 100 karakter');

const kategori = z
  .string('Kategori wajib diisi')
  .trim()
  .min(2, 'Kategori minimal 2 karakter')
  .max(255, 'Kategori maksimal 255 karakter');

const satuan = z
  .string('Satuan wajib diisi')
  .trim()
  .min(1, 'Satuan minimal 1 karakter')
  .max(20, 'Satuan maksimal 20 karakter');

const jumlah = z
  .number('Jumlah harus berupa angka')
  .int('Jumlah harus bilangan bulat')
  .min(0, 'Jumlah minimal 0');

export const createInventorySchema = z.object({
  nama_barang: namaBarang,
  kategori,
  kondisi: kondisiEnum.default('Baik'),
  satuan: satuan.default('pcs'),
  jumlah: jumlah.default(0),
});

export const updateInventorySchema = z
  .object({
    nama_barang: namaBarang.optional(),
    kategori: kategori.optional(),
    kondisi: kondisiEnum.optional(),
    satuan: satuan.optional(),
    jumlah: jumlah.optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'Isi minimal salah satu: nama_barang, kategori, kondisi, satuan, atau jumlah',
  });
