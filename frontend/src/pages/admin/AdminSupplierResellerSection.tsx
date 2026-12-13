import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface ProductLite {
  id: string;
  nama_barang: string;
  harga_jual: number;
  stok: number;
  satuan: string;
}

interface InventoryLite {
  id: string;
  nama_barang: string;
  kategori: string;
  jumlah: number;
  satuan: string;
}

type SupplierKategori = 'produk' | 'inventaris';

interface SupplierItem {
  id: string;
  nama_supplier: string;
  kategori: SupplierKategori;
  kontak_pic: string;
  no_whatsapp: string;
  email: string;
  alamat: string;
  catatan: string;
  is_active: boolean;
  total_restock: number;
  total_unit_masuk: number;
}

interface RestockItem {
  id: string;
  restock_code: string;
  nama_supplier: string;
  supplier_kategori?: SupplierKategori;
  target_type?: SupplierKategori;
  nama_barang: string;
  satuan: string;
  qty: number;
  harga_beli_satuan: number;
  total_biaya: number;
  catatan: string;
  created_at: string;
}

interface ResellerItem {
  id: string;
  nama_reseller: string;
  nama_toko: string;
  no_whatsapp: string;
  kota: string;
  diskon_persen: number;
  is_active: boolean;
  total_orders: number;
  total_belanja: number;
}

interface ResellerOrderItem {
  id: string;
  order_code: string;
  nama_reseller: string;
  nama_toko: string;
  nama_barang: string;
  satuan: string;
  qty: number;
  harga_satuan: number;
  total_harga: number;
  status: 'pending' | 'selesai' | 'dibatalkan';
  catatan: string;
  created_at: string;
}

const EMPTY_INVENTORIES: InventoryLite[] = [];

function parseStrictInt(raw: string): number | null {
  const s = raw.trim();
  if (!/^-?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}

function isValidWaPhone(raw: string): boolean {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  return /^(08|628|\+628)\d{7,12}$/.test(cleaned);
}

export default function AdminSupplierResellerSection({
  mode,
  products,
  inventories = EMPTY_INVENTORIES,
  onStockChanged,
}: {
  mode: 'supplier' | 'reseller';
  products: ProductLite[];
  inventories?: InventoryLite[];
  onStockChanged: () => void;
}) {
  const { user } = useAuth();
  const role = String(user?.role || '').toLowerCase();
  const isOwner = role === 'admin' && Boolean(user?.isOwner);
  const canOperate = role === 'admin';
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [supplierFilter, setSupplierFilter] = useState<'all' | SupplierKategori>('all');
  const [restocks, setRestocks] = useState<RestockItem[]>([]);
  const [resellers, setResellers] = useState<ResellerItem[]>([]);
  const [resellerOrders, setResellerOrders] = useState<ResellerOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Supplier modal
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierItem | null>(null);
  const [supplierForm, setSupplierForm] = useState({
    nama_supplier: '',
    kategori: 'produk' as SupplierKategori,
    kontak_pic: '',
    no_whatsapp: '',
    email: '',
    alamat: '',
    catatan: '',
  });

  // Restock modal
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [restockForm, setRestockForm] = useState({
    supplier_id: '',
    product_id: '',
    inventaris_id: '',
    qty: '',
    harga_beli_satuan: '',
    catatan: '',
  });

  // Reseller modal
  const [showResellerModal, setShowResellerModal] = useState(false);
  const [editingReseller, setEditingReseller] = useState<ResellerItem | null>(null);
  const [resellerForm, setResellerForm] = useState({
    nama_reseller: '',
    nama_toko: '',
    no_whatsapp: '',
    kota: '',
    diskon_persen: '',
  });

  // Reseller order modal
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    reseller_id: '',
    product_id: '',
    qty: '',
    harga_satuan: '',
    catatan: '',
  });
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (mode === 'supplier') {
        const [supRes, rstRes] = await Promise.all([api.get('/suppliers'), api.get('/suppliers/restocks')]);
        const sList = Array.isArray(supRes.data?.data) ? supRes.data.data : [];
        setSuppliers(sList);
        setRestocks(Array.isArray(rstRes.data?.data) ? rstRes.data.data : []);
        if (sList.length > 0) setRestockForm((f) => (f.supplier_id ? f : { ...f, supplier_id: sList[0].id }));
      } else {
        const [rsRes, roRes] = await Promise.all([api.get('/resellers'), api.get('/resellers/orders')]);
        const rList = Array.isArray(rsRes.data?.data) ? rsRes.data.data : [];
        setResellers(rList);
        setResellerOrders(Array.isArray(roRes.data?.data) ? roRes.data.data : []);
        if (rList.length > 0) setOrderForm((f) => (f.reseller_id ? f : { ...f, reseller_id: rList[0].id }));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat data mitra.');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (products.length > 0) {
      setRestockForm((f) => (f.product_id ? f : { ...f, product_id: products[0].id }));
      setOrderForm((f) => (f.product_id ? f : { ...f, product_id: products[0].id }));
    }
    if (inventories.length > 0) {
      setRestockForm((f) => (f.inventaris_id ? f : { ...f, inventaris_id: inventories[0].id }));
    }
  }, [products, inventories]);

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const nama = supplierForm.nama_supplier.trim();
    if (!nama) {
      setModalError('Nama supplier wajib diisi.');
      return;
    }
    if (nama.length < 2) {
      setModalError('Nama supplier minimal 2 karakter.');
      return;
    }
    if (supplierForm.no_whatsapp.trim() && !isValidWaPhone(supplierForm.no_whatsapp)) {
      setModalError('Format nomor WhatsApp tidak valid (gunakan angka, contoh: 081234567890).');
      return;
    }
    if (supplierForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supplierForm.email.trim())) {
      setModalError('Format email supplier tidak valid.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingSupplier) {
        await api.patch(`/suppliers/${editingSupplier.id}`, {
          ...supplierForm,
          nama_supplier: nama,
        });
        setNotice('Supplier berhasil diperbarui.');
      } else {
        await api.post('/suppliers', {
          ...supplierForm,
          nama_supplier: nama,
        });
        setNotice('Supplier baru berhasil ditambahkan.');
      }
      setShowSupplierModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Gagal menyimpan supplier.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedRestockSupplier = suppliers.find((s) => s.id === restockForm.supplier_id);
  const isInventoryRestock = selectedRestockSupplier?.kategori === 'inventaris';

  const handleCreateRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (!restockForm.supplier_id) {
      setModalError('Pilih supplier terlebih dahulu.');
      return;
    }
    if (selectedRestockSupplier && !selectedRestockSupplier.is_active) {
      setModalError('Supplier yang dipilih sedang nonaktif.');
      return;
    }
    if (isInventoryRestock && !restockForm.inventaris_id) {
      setModalError('Pilih barang inventaris terlebih dahulu.');
      return;
    }
    if (!isInventoryRestock && !restockForm.product_id) {
      setModalError('Pilih produk terlebih dahulu.');
      return;
    }

    if (!restockForm.qty.trim()) {
      setModalError('Qty masuk wajib diisi.');
      return;
    }
    const parsedQty = parseStrictInt(restockForm.qty);
    if (parsedQty === null) {
      setModalError('Qty masuk harus berupa angka bulat (tidak boleh huruf atau desimal).');
      return;
    }
    if (parsedQty < 1 || parsedQty > 10000) {
      setModalError('Qty masuk harus antara 1 sampai 10.000 unit (tidak boleh 0 atau minus).');
      return;
    }

    if (!restockForm.harga_beli_satuan.trim()) {
      setModalError('Harga beli per unit wajib diisi.');
      return;
    }
    const parsedHarga = parseStrictInt(restockForm.harga_beli_satuan);
    if (parsedHarga === null) {
      setModalError('Harga beli per unit harus berupa angka bulat (tidak boleh huruf atau desimal).');
      return;
    }
    if (parsedHarga < 0 || parsedHarga > 100000000) {
      setModalError('Harga beli per unit harus antara Rp 0 sampai Rp 100.000.000 (tidak boleh minus).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = isInventoryRestock
        ? {
            supplier_id: restockForm.supplier_id,
            inventaris_id: restockForm.inventaris_id,
            qty: parsedQty,
            harga_beli_satuan: parsedHarga,
            catatan: restockForm.catatan.trim(),
          }
        : {
            supplier_id: restockForm.supplier_id,
            product_id: restockForm.product_id,
            qty: parsedQty,
            harga_beli_satuan: parsedHarga,
            catatan: restockForm.catatan.trim(),
          };
      const res = await api.post('/suppliers/restocks', payload);
      setNotice(res.data?.message || 'Restok berhasil dicatat.');
      setShowRestockModal(false);
      await loadAll();
      onStockChanged();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Gagal mencatat restok.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSupplierActive = async (s: SupplierItem) => {
    setError('');
    try {
      await api.patch(`/suppliers/${s.id}`, { is_active: !s.is_active });
      setNotice(`Supplier ${s.nama_supplier} ${!s.is_active ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await loadAll();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status supplier.');
    }
  };

  const filteredSuppliers =
    supplierFilter === 'all' ? suppliers : suppliers.filter((s) => s.kategori === supplierFilter);

  const toWaUrl = (phone: string, namaSupplier: string) => {
    const digits = String(phone || '').replace(/[^0-9]/g, '');
    const waDigits = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    const text = encodeURIComponent(
      `Halo ${namaSupplier}, kami dari Studio Cukur ingin melakukan koordinasi pemesanan / restok barang.`
    );
    return `https://wa.me/${waDigits}?text=${text}`;
  };

  const handleSaveReseller = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    const namaReseller = resellerForm.nama_reseller.trim();
    const namaToko = resellerForm.nama_toko.trim();
    const wa = resellerForm.no_whatsapp.trim();
    const kota = resellerForm.kota.trim();

    if (!namaReseller) {
      setModalError('Nama reseller wajib diisi.');
      return;
    }
    if (namaReseller.length < 2) {
      setModalError('Nama reseller minimal 2 karakter.');
      return;
    }
    if (!namaToko) {
      setModalError('Nama toko / usaha wajib diisi.');
      return;
    }
    if (!wa) {
      setModalError('Nomor WhatsApp wajib diisi.');
      return;
    }
    if (!isValidWaPhone(wa)) {
      setModalError('Nomor WhatsApp tidak valid (gunakan angka diawali 08 atau 628, contoh: 081234567890).');
      return;
    }
    if (!kota) {
      setModalError('Kota wajib diisi.');
      return;
    }
    if (!resellerForm.diskon_persen.trim()) {
      setModalError('Diskon khusus reseller (%) wajib diisi.');
      return;
    }
    const parsedDiskon = parseStrictInt(resellerForm.diskon_persen);
    if (parsedDiskon === null) {
      setModalError('Diskon reseller harus berupa angka bulat (tidak boleh huruf atau desimal).');
      return;
    }
    if (parsedDiskon < 0 || parsedDiskon > 90) {
      setModalError('Diskon reseller harus antara 0% sampai 90% (tidak boleh minus).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        nama_reseller: namaReseller,
        nama_toko: namaToko,
        no_whatsapp: wa,
        kota,
        diskon_persen: parsedDiskon,
      };
      if (editingReseller) {
        await api.patch(`/resellers/${editingReseller.id}`, payload);
        setNotice('Data reseller diperbarui.');
      } else {
        await api.post('/resellers', payload);
        setNotice('Reseller baru ditambahkan.');
      }
      setShowResellerModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Gagal menyimpan reseller.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateResellerOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (!orderForm.reseller_id) {
      setModalError('Pilih reseller terlebih dahulu.');
      return;
    }
    if (!orderForm.product_id) {
      setModalError('Pilih produk terlebih dahulu.');
      return;
    }
    if (!orderForm.qty.trim()) {
      setModalError('Qty order wajib diisi.');
      return;
    }
    const parsedQty = parseStrictInt(orderForm.qty);
    if (parsedQty === null) {
      setModalError('Qty order harus berupa angka bulat (tidak boleh huruf atau desimal).');
      return;
    }
    if (parsedQty < 1 || parsedQty > 10000) {
      setModalError('Qty order harus antara 1 sampai 10.000 unit (tidak boleh 0 atau minus).');
      return;
    }
    const targetProd = products.find((p) => p.id === orderForm.product_id);
    if (targetProd && parsedQty > targetProd.stok) {
      setModalError(`Stok "${targetProd.nama_barang}" tidak mencukupi (tersisa ${targetProd.stok} ${targetProd.satuan}).`);
      return;
    }

    let parsedHargaSatuan: number | undefined;
    if (orderForm.harga_satuan.trim() !== '') {
      const val = parseStrictInt(orderForm.harga_satuan);
      if (val === null) {
        setModalError('Harga per unit harus berupa angka bulat (tidak boleh huruf atau desimal).');
        return;
      }
      if (val < 0 || val > 100000000) {
        setModalError('Harga per unit tidak boleh bernilai minus atau melebihi Rp 100.000.000.');
        return;
      }
      parsedHargaSatuan = val;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/resellers/orders', {
        reseller_id: orderForm.reseller_id,
        product_id: orderForm.product_id,
        qty: parsedQty,
        ...(parsedHargaSatuan !== undefined ? { harga_satuan: parsedHargaSatuan } : {}),
        catatan: orderForm.catatan.trim(),
      });
      setNotice(res.data?.message || 'Order reseller berhasil dibuat.');
      setShowOrderModal(false);
      await loadAll();
      onStockChanged();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Gagal membuat order reseller.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelResellerOrder = async (orderId: string) => {
    setError('');
    try {
      await api.patch(`/resellers/orders/${orderId}/status`, { status: 'dibatalkan' });
      setNotice('Order reseller dibatalkan dan stok produk dikembalikan.');
      await loadAll();
      onStockChanged();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal membatalkan order.');
    }
  };

  const selectedResellerObj = resellers.find((r) => r.id === orderForm.reseller_id);
  const selectedProdObj = products.find((p) => p.id === orderForm.product_id);
  const autoResellerPrice =
    selectedProdObj && selectedResellerObj
      ? Math.round((selectedProdObj.harga_jual * (100 - selectedResellerObj.diskon_persen)) / 100)
      : selectedProdObj?.harga_jual || 0;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="cursor-pointer">
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
          {error}
        </div>
      )}

      {mode === 'supplier' ? (
        <>
          <div className="rounded-2xl p-6 metallic-glass bg-[#1c2432]/95 border border-white/20 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <h2 className="font-headline font-black text-base uppercase text-white">Daftar Supplier</h2>
                <p className="text-xs text-slate-400">Kelola supplier produk maupun supplier inventaris beserta kontak langsung &amp; restok masuk.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSupplier(null);
                      setModalError('');
                      setSupplierForm({
                        nama_supplier: '',
                        kategori: supplierFilter === 'inventaris' ? 'inventaris' : 'produk',
                        kontak_pic: '',
                        no_whatsapp: '',
                        email: '',
                        alamat: '',
                        catatan: '',
                      });
                      setShowSupplierModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-headline font-bold uppercase text-white cursor-pointer"
                  >
                    + Tambah Supplier
                  </button>
                )}
                {canOperate && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalError('');
                      setRestockForm((f) => ({ ...f, qty: '', harga_beli_satuan: '', catatan: '' }));
                      setShowRestockModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 text-xs font-headline font-black uppercase cursor-pointer shadow-md transition-all"
                  >
                    + Catat Restok Masuk
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-[#121822] border border-white/10 p-1">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'produk', label: 'Supplier Produk' },
                  { id: 'inventaris', label: 'Supplier Inventaris' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSupplierFilter(f.id as 'all' | SupplierKategori)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-headline font-bold uppercase tracking-wider cursor-pointer transition-all ${
                      supplierFilter === f.id ? 'bg-white text-neutral-900' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="text-xs text-slate-400 py-6 text-center">Memuat data supplier...</div>
            ) : filteredSuppliers.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">Belum ada supplier untuk kategori ini.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-200">
                  <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Supplier &amp; Kategori</th>
                      <th className="px-4 py-3">PIC &amp; Kontak</th>
                      <th className="px-4 py-3">Alamat</th>
                      <th className="px-4 py-3">Total Restok</th>
                      <th className="px-4 py-3 text-right">Hubungi &amp; Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredSuppliers.map((s) => (
                      <tr key={s.id} className="hover:bg-white/5">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white">{s.nama_supplier}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[9px] font-headline font-black uppercase border ${
                                s.kategori === 'inventaris'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                  : 'bg-[#9cb4cc]/20 text-[#cbd9e6] border-[#9cb4cc]/40'
                              }`}
                            >
                              {s.kategori === 'inventaris' ? 'Inventaris' : 'Produk'}
                            </span>
                            {!s.is_active && (
                              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/35 text-[9px] font-bold uppercase">
                                Nonaktif
                              </span>
                            )}
                          </div>
                          {s.catatan && <div className="text-[11px] text-slate-400 mt-0.5">{s.catatan}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <div>{s.kontak_pic || '-'}</div>
                          <div className="text-[11px] text-[#9cb4cc]">{s.no_whatsapp || s.email || '-'}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{s.alamat || '-'}</td>
                        <td className="px-4 py-3">
                          <span className="font-bold text-[#9cb4cc]">{s.total_unit_masuk} unit</span>
                          <span className="text-slate-400 ml-1">({s.total_restock}x)</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            {s.no_whatsapp && (
                              <a
                                href={toWaUrl(s.no_whatsapp, s.nama_supplier)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0b7a4b] hover:bg-[#0d9259] text-white text-[10px] font-headline font-bold uppercase tracking-wider"
                                title={`Chat WhatsApp ${s.nama_supplier}`}
                              >
                                <span className="material-symbols-outlined text-[13px]">chat</span>
                                <span>WhatsApp</span>
                              </a>
                            )}
                            {s.email && (
                              <a
                                href={`mailto:${s.email}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#9cb4cc]/20 hover:bg-[#9cb4cc]/35 border border-[#9cb4cc]/40 text-[#cbd9e6] text-[10px] font-headline font-bold uppercase tracking-wider"
                                title={`Email ${s.email}`}
                              >
                                <span className="material-symbols-outlined text-[13px]">mail</span>
                                <span>Email</span>
                              </a>
                            )}
                            {isOwner && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSupplier(s);
                                    setModalError('');
                                    setSupplierForm({
                                      nama_supplier: s.nama_supplier,
                                      kategori: s.kategori === 'inventaris' ? 'inventaris' : 'produk',
                                      kontak_pic: s.kontak_pic,
                                      no_whatsapp: s.no_whatsapp,
                                      email: s.email,
                                      alamat: s.alamat,
                                      catatan: s.catatan,
                                    });
                                    setShowSupplierModal(true);
                                  }}
                                  title={`Edit ${s.nama_supplier}`}
                                  aria-label={`Edit ${s.nama_supplier}`}
                                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all cursor-pointer active:scale-95"
                                >
                                  <span className="material-symbols-outlined text-[17px]">edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleSupplierActive(s)}
                                  title={s.is_active ? 'Nonaktifkan Supplier' : 'Aktifkan Supplier'}
                                  aria-label={`${s.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${s.nama_supplier}`}
                                  className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                    s.is_active
                                      ? 'bg-white/10 hover:bg-[#9e3546]/35 border-white/10 hover:border-[#c97885]/40 text-slate-300 hover:text-[#f0c4cb]'
                                      : 'bg-white/10 hover:bg-emerald-500/25 border-white/10 hover:border-emerald-400/40 text-slate-300 hover:text-emerald-200'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[17px]">
                                    {s.is_active ? 'block' : 'check_circle'}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl p-6 metallic-glass bg-[#1c2432]/95 border border-white/20 space-y-4">
            <h3 className="font-headline font-black text-sm uppercase text-white">Riwayat Restok Barang Masuk</h3>
            {restocks.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada riwayat restok dari supplier.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-200">
                  <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Kode</th>
                      <th className="px-4 py-3">Supplier</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Barang / Produk</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Total Biaya</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {restocks.map((r) => {
                      const kat = r.target_type || r.supplier_kategori || 'produk';
                      return (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-bold text-[#9cb4cc]">{r.restock_code}</td>
                          <td className="px-4 py-3 text-white">{r.nama_supplier}</td>
                          <td className="px-4 py-3 uppercase text-[10px] font-bold">
                            <span
                              className={`px-2 py-0.5 rounded border ${
                                kat === 'inventaris'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                  : 'bg-[#9cb4cc]/20 text-[#cbd9e6] border-[#9cb4cc]/40'
                              }`}
                            >
                              {kat}
                            </span>
                          </td>
                          <td className="px-4 py-3">{r.nama_barang}</td>
                          <td className="px-4 py-3 font-bold text-emerald-300">+{r.qty} {r.satuan}</td>
                          <td className="px-4 py-3 tabular-nums">Rp {Number(r.total_biaya).toLocaleString('id-ID')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="rounded-2xl p-6 metallic-glass bg-[#1c2432]/95 border border-white/20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline font-black text-base uppercase text-white">Daftar Reseller &amp; Mitra</h2>
                <p className="text-xs text-slate-400">Mitra penjualan produk dengan diskon khusus &amp; pencatatan order grosir.</p>
              </div>
              {canOperate && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReseller(null);
                      setModalError('');
                      setResellerForm({ nama_reseller: '', nama_toko: '', no_whatsapp: '', kota: '', diskon_persen: '' });
                      setShowResellerModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-headline font-bold uppercase text-white cursor-pointer"
                  >
                    + Tambah Reseller
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError('');
                      setOrderForm((f) => ({ ...f, qty: '', harga_satuan: '', catatan: '' }));
                      setShowOrderModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white text-neutral-900 text-xs font-headline font-black uppercase cursor-pointer"
                  >
                    + Buat Order Reseller
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <div className="text-xs text-slate-400 py-6 text-center">Memuat data reseller...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-200">
                  <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Reseller / Toko</th>
                      <th className="px-4 py-3">Kota &amp; WA</th>
                      <th className="px-4 py-3">Diskon Mitra</th>
                      <th className="px-4 py-3">Total Belanja</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {resellers.map((rs) => (
                      <tr key={rs.id} className="hover:bg-white/5">
                        <td className="px-4 py-3">
                          <div className="font-bold text-white">{rs.nama_reseller}</div>
                          <div className="text-[11px] text-slate-400">{rs.nama_toko || '-'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div>{rs.kota || '-'}</div>
                          <div className="text-[11px] text-[#9cb4cc]">{rs.no_whatsapp || '-'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded bg-[#9cb4cc]/20 text-[#cbd9e6] font-bold">
                            {rs.diskon_persen}%
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <span className="font-bold text-white">Rp {Number(rs.total_belanja).toLocaleString('id-ID')}</span>
                          <span className="text-slate-400 ml-1">({rs.total_orders}x)</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canOperate ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReseller(rs);
                                setModalError('');
                                setResellerForm({
                                  nama_reseller: rs.nama_reseller,
                                  nama_toko: rs.nama_toko,
                                  no_whatsapp: rs.no_whatsapp,
                                  kota: rs.kota,
                                  diskon_persen: String(rs.diskon_persen ?? ''),
                                });
                                setShowResellerModal(true);
                              }}
                              title={`Edit ${rs.nama_reseller}`}
                              aria-label={`Edit ${rs.nama_reseller}`}
                              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all cursor-pointer active:scale-95"
                            >
                              <span className="material-symbols-outlined text-[17px]">edit</span>
                            </button>
                          ) : (
                            <span className="text-slate-500 text-[10px] uppercase">View Only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl p-6 metallic-glass bg-[#1c2432]/95 border border-white/20 space-y-4">
            <h3 className="font-headline font-black text-sm uppercase text-white">Riwayat Order Reseller</h3>
            {resellerOrders.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada transaksi reseller.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-200">
                  <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Kode</th>
                      <th className="px-4 py-3">Reseller</th>
                      <th className="px-4 py-3">Produk &amp; Qty</th>
                      <th className="px-4 py-3">Total Harga</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {resellerOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-bold text-[#9cb4cc]">{o.order_code}</td>
                        <td className="px-4 py-3">
                          <div className="text-white font-semibold">{o.nama_reseller}</div>
                          <div className="text-[11px] text-slate-400">{o.nama_toko}</div>
                        </td>
                        <td className="px-4 py-3">
                          {o.nama_barang} × <strong>{o.qty} {o.satuan}</strong>
                        </td>
                        <td className="px-4 py-3 tabular-nums font-bold text-white">
                          Rp {Number(o.total_harga).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-3 uppercase text-[10px] font-bold">
                          <span className={o.status === 'dibatalkan' ? 'text-rose-300' : 'text-emerald-300'}>
                            {o.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canOperate && o.status !== 'dibatalkan' ? (
                            <button
                              type="button"
                              onClick={() => handleCancelResellerOrder(o.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#9e3546]/25 border border-[#c97885]/40 text-[#f0c4cb] text-[10px] font-bold uppercase cursor-pointer"
                            >
                              Batalkan
                            </button>
                          ) : (
                            <span className="text-slate-500 text-[10px]">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal Supplier (Khusus Owner) */}
      {isOwner && showSupplierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <h3 className="font-headline font-black text-base uppercase">
              {editingSupplier ? 'Edit Supplier' : 'Tambah Supplier'}
            </h3>
            {modalError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs font-medium">
                {modalError}
              </div>
            )}
            <form noValidate onSubmit={handleSaveSupplier} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Kategori Supplier</label>
                <select
                  value={supplierForm.kategori}
                  onChange={(e) => setSupplierForm({ ...supplierForm, kategori: e.target.value as SupplierKategori })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                >
                  <option value="produk">Supplier Produk</option>
                  <option value="inventaris">Supplier Inventaris</option>
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Nama Supplier"
                value={supplierForm.nama_supplier}
                onChange={(e) => setSupplierForm({ ...supplierForm, nama_supplier: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
              />
              <input
                type="text"
                placeholder="Nama PIC"
                value={supplierForm.kontak_pic}
                onChange={(e) => setSupplierForm({ ...supplierForm, kontak_pic: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="tel"
                  placeholder="No. WhatsApp"
                  value={supplierForm.no_whatsapp}
                  onChange={(e) => setSupplierForm({ ...supplierForm, no_whatsapp: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={supplierForm.email}
                  onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <input
                type="text"
                placeholder="Alamat"
                value={supplierForm.alamat}
                onChange={(e) => setSupplierForm({ ...supplierForm, alamat: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
              />
              <input
                type="text"
                placeholder="Catatan"
                value={supplierForm.catatan}
                onChange={(e) => setSupplierForm({ ...supplierForm, catatan: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowSupplierModal(false)} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-white text-neutral-900 font-black uppercase cursor-pointer">
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Restok */}
      {showRestockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <h3 className="font-headline font-black text-base uppercase">Catat Barang Masuk (Restok)</h3>
            {modalError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs font-medium">
                {modalError}
              </div>
            )}
            <form noValidate onSubmit={handleCreateRestock} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Supplier</label>
                <select
                  value={restockForm.supplier_id}
                  onChange={(e) => setRestockForm({ ...restockForm, supplier_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama_supplier} ({s.kategori === 'inventaris' ? 'Inventaris' : 'Produk'})
                    </option>
                  ))}
                </select>
              </div>
              {isInventoryRestock ? (
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Barang Inventaris</label>
                  <select
                    value={restockForm.inventaris_id}
                    onChange={(e) => setRestockForm({ ...restockForm, inventaris_id: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  >
                    {inventories.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.nama_barang} (Stok: {inv.jumlah} {inv.satuan})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Produk</label>
                  <select
                    value={restockForm.product_id}
                    onChange={(e) => setRestockForm({ ...restockForm, product_id: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.nama_barang} (Stok: {p.stok})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Qty Masuk *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 10"
                    value={restockForm.qty}
                    onChange={(e) => setRestockForm({ ...restockForm, qty: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Harga Beli / Unit *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 30000"
                    value={restockForm.harga_beli_satuan}
                    onChange={(e) => setRestockForm({ ...restockForm, harga_beli_satuan: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Catatan (opsional)"
                value={restockForm.catatan}
                onChange={(e) => setRestockForm({ ...restockForm, catatan: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowRestockModal(false)} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-white text-neutral-900 font-black uppercase cursor-pointer">
                  {submitting ? 'Memproses...' : 'Simpan Restok'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reseller */}
      {showResellerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <h3 className="font-headline font-black text-base uppercase">
              {editingReseller ? 'Edit Reseller' : 'Tambah Reseller / Mitra'}
            </h3>
            {modalError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs font-medium">
                {modalError}
              </div>
            )}
            <form noValidate onSubmit={handleSaveReseller} className="space-y-3 text-xs">
              <input
                type="text"
                placeholder="Nama Reseller *"
                value={resellerForm.nama_reseller}
                onChange={(e) => setResellerForm({ ...resellerForm, nama_reseller: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
              />
              <input
                type="text"
                placeholder="Nama Toko / Usaha *"
                value={resellerForm.nama_toko}
                onChange={(e) => setResellerForm({ ...resellerForm, nama_toko: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="tel"
                  placeholder="No. WhatsApp * (08...)"
                  value={resellerForm.no_whatsapp}
                  onChange={(e) => setResellerForm({ ...resellerForm, no_whatsapp: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
                />
                <input
                  type="text"
                  placeholder="Kota *"
                  value={resellerForm.kota}
                  onChange={(e) => setResellerForm({ ...resellerForm, kota: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Diskon Khusus Reseller (%) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Contoh: 10 (0 - 90)"
                  value={resellerForm.diskon_persen}
                  onChange={(e) => setResellerForm({ ...resellerForm, diskon_persen: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowResellerModal(false)} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-white text-neutral-900 font-black uppercase cursor-pointer">
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Order Reseller */}
      {showOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <h3 className="font-headline font-black text-base uppercase">Buat Order Grosir Reseller</h3>
            {modalError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs font-medium">
                {modalError}
              </div>
            )}
            <form noValidate onSubmit={handleCreateResellerOrder} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Reseller</label>
                <select
                  value={orderForm.reseller_id}
                  onChange={(e) => setOrderForm({ ...orderForm, reseller_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                >
                  {resellers.map((r) => (
                    <option key={r.id} value={r.id}>{r.nama_reseller} — {r.nama_toko} (Diskon {r.diskon_persen}%)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Produk</label>
                <select
                  value={orderForm.product_id}
                  onChange={(e) => setOrderForm({ ...orderForm, product_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.nama_barang} (Stok: {p.stok})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Qty *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 5"
                    value={orderForm.qty}
                    onChange={(e) => setOrderForm({ ...orderForm, qty: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Harga / Unit (Opsional)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder={`Otomatis: Rp ${autoResellerPrice.toLocaleString('id-ID')}`}
                    value={orderForm.harga_satuan}
                    onChange={(e) => setOrderForm({ ...orderForm, harga_satuan: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white placeholder-slate-500"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Catatan order (opsional)"
                value={orderForm.catatan}
                onChange={(e) => setOrderForm({ ...orderForm, catatan: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowOrderModal(false)} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-white text-neutral-900 font-black uppercase cursor-pointer">
                  {submitting ? 'Memproses...' : 'Buat Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

