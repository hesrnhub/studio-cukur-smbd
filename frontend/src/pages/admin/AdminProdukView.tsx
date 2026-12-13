import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadCsv } from '../../lib/csv';
import { resolveProductImage } from '../../lib/produkImage';
import AdminSupplierResellerSection from './AdminSupplierResellerSection';

type ProductCategory = 'styling' | 'care' | 'tools';
type OrderStatus = 'pending' | 'selesai' | 'dibatalkan';

interface ProductDto {
  id: string;
  nama_barang: string;
  kategori: ProductCategory;
  specs: string;
  deskripsi_barang: string;
  harga_jual: number;
  stok: number;
  satuan: string;
  image_url?: string;
  is_active?: boolean;
  tersedia: boolean;
}

interface ProductOrderDto {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  nama_barang: string;
  kategori: ProductCategory;
  qty: number;
  harga_satuan: number;
  total_harga: number;
  status: OrderStatus;
  created_at: string;
  confirmed_by_id?: string | null;
  confirmed_by_name?: string;
  confirmed_by_role?: string;
  confirmed_at?: string | null;
}

interface OrderSummary {
  totalOrders: number;
  totalQty: number;
  totalRevenue: number;
  pendingCount: number;
}

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  styling: 'Styling & Pomade',
  care: 'Hair Care',
  tools: 'Alat & Shaving Tools',
};

const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  pending: {
    label: 'Menunggu Studio',
    badgeClass: 'bg-[#9cb4cc]/15 text-[#cbd9e6] border-[#9cb4cc]/35',
    dotClass: 'bg-[#9cb4cc]',
  },
  selesai: {
    label: 'Selesai',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  dibatalkan: {
    label: 'Dibatalkan',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-400',
  },
};

const EMPTY_FORM = {
  nama_barang: '',
  kategori: '' as '' | ProductCategory,
  deskripsi_barang: '',
  harga_jual: '',
  stok: '',
  satuan: '',
  image_url: '',
};

const UNIT_OPTIONS = ['Pcs', 'Botol', 'Pack', 'Tube', 'Jar', 'Unit'];

const compressImageFile = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 500;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

const ORDERS_PER_PAGE = 5;

const formatTanggalWaktu = (iso: string) => {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

export default function AdminProdukView() {
  const { user } = useAuth();
  const canManage = String(user?.role || '').toLowerCase() === 'admin';
  const [produkSubTab, setProdukSubTab] = useState<'katalog' | 'reseller'>('katalog');

  // Product catalog states
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [searchProduct, setSearchProduct] = useState('');
  const [categoryProductFilter, setCategoryProductFilter] = useState<'all' | ProductCategory>('all');

  // Product modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const categorySelectRef = useRef<HTMLSelectElement>(null);
  const priceInputRef = useRef<HTMLInputElement>(null);
  const stockInputRef = useRef<HTMLInputElement>(null);
  const unitSelectRef = useRef<HTMLSelectElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const descInputRef = useRef<HTMLInputElement>(null);

  const handleFieldEnter = (
    e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    nextRef?: RefObject<HTMLInputElement | HTMLSelectElement | null>
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      nextRef?.current?.focus();
    }
  };

  // Incoming product orders recap states
  const [orders, setOrders] = useState<ProductOrderDto[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderCategoryFilter, setOrderCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [orderStartDate, setOrderStartDate] = useState('');
  const [orderEndDate, setOrderEndDate] = useState('');
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderTotalPages, setOrderTotalPages] = useState(1);
  const [orderSummary, setOrderSummary] = useState<OrderSummary>({
    totalOrders: 0,
    totalQty: 0,
    totalRevenue: 0,
    pendingCount: 0,
  });
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await api.get<{ data: ProductDto[] }>('/products', { params: { all: 'true' } });
      setProducts(res.data?.data || []);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal memuat daftar produk', 'error');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const params: Record<string, string | number> = {
        page: orderPage,
        limit: ORDERS_PER_PAGE,
        status: orderStatusFilter,
        kategori: orderCategoryFilter,
      };
      if (orderSearch.trim()) params.search = orderSearch.trim();
      if (orderStartDate) params.startDate = orderStartDate;
      if (orderEndDate) params.endDate = orderEndDate;

      const res = await api.get<{
        data: ProductOrderDto[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
        summary: OrderSummary;
      }>('/products/orders', { params });

      setOrders(res.data?.data || []);
      setOrderTotal(res.data?.pagination?.total ?? 0);
      setOrderTotalPages(res.data?.pagination?.totalPages ?? 1);
      setOrderSummary(
        res.data?.summary || {
          totalOrders: 0,
          totalQty: 0,
          totalRevenue: 0,
          pendingCount: 0,
        }
      );
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal memuat rekap pesanan produk', 'error');
    } finally {
      setLoadingOrders(false);
    }
  }, [orderPage, orderStatusFilter, orderCategoryFilter, orderSearch, orderStartDate, orderEndDate]);

  const handleDownloadOrdersCsv = async () => {
    try {
      const params: Record<string, string> = {
        status: orderStatusFilter,
        kategori: orderCategoryFilter,
      };
      if (orderSearch.trim()) params.search = orderSearch.trim();
      if (orderStartDate) params.startDate = orderStartDate;
      if (orderEndDate) params.endDate = orderEndDate;
      const res = await api.get<{ data: ProductOrderDto[] }>('/products/orders/export', { params });
      const exportRows = res.data?.data || orders;

      const activeTotal = exportRows
        .filter((o) => o.status !== 'dibatalkan')
        .reduce((sum, o) => sum + Number(o.total_harga || 0), 0);

      const csvRows: Array<Array<string | number>> = exportRows.map((o, idx) => [
        idx + 1,
        o.order_code,
        new Date(o.created_at).toLocaleString('id-ID'),
        o.customer_name,
        o.customer_phone || '-',
        o.nama_barang,
        CATEGORY_LABELS[o.kategori] || o.kategori,
        Number(o.qty || 0),
        Number(o.harga_satuan || 0),
        Number(o.total_harga || 0),
        o.status,
        o.confirmed_by_name ? `${o.confirmed_by_name}${o.confirmed_by_role ? ` (${o.confirmed_by_role})` : ''}` : '-',
        o.confirmed_at ? new Date(o.confirmed_at).toLocaleString('id-ID') : '-',
      ]);
      csvRows.push(['TOTAL', '', '', `${exportRows.length} pesanan`, '', '', '', '', '', activeTotal, '', '', '']);

      const dateTag = orderStartDate && orderEndDate
        ? `${orderStartDate}-sd-${orderEndDate}`
        : new Date().toISOString().slice(0, 10);
      downloadCsv(
        `pesanan-produk-${dateTag}.csv`,
        ['No', 'Kode Order', 'Waktu', 'Customer', 'No. WhatsApp', 'Produk', 'Kategori', 'Qty', 'Harga Satuan (Rp)', 'Total Harga (Rp)', 'Status', 'Dikonfirmasi Oleh', 'Waktu Konfirmasi'],
        csvRows
      );
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal mengunduh CSV pesanan produk.', 'error');
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: ProductDto) => {
    setEditingId(item.id);
    setForm({
      nama_barang: item.nama_barang,
      kategori: item.kategori || 'styling',
      deskripsi_barang: item.deskripsi_barang || '',
      harga_jual: String(item.harga_jual ?? 0),
      stok: String(item.stok ?? 0),
      satuan: item.satuan || 'Pcs',
      image_url: resolveProductImage(item.nama_barang, item.image_url),
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('File foto harus berupa gambar (JPG, PNG, atau WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Ukuran file foto maksimal 5 MB.');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setForm((f) => ({ ...f, image_url: compressed }));
      if (formError) setFormError(null);
    } catch (err: any) {
      setFormError(err?.message || 'Gagal memproses foto produk.');
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = form.nama_barang.trim();
    const trimmedDesc = form.deskripsi_barang.trim();
    const trimmedImage = form.image_url.trim();
    const hargaRaw = form.harga_jual.trim();
    const stokRaw = form.stok.trim();
    const kategori = form.kategori;
    const satuan = form.satuan.trim();

    if (!trimmedName || !kategori || !hargaRaw || !stokRaw || !satuan || !trimmedImage || !trimmedDesc) {
      setFormError('Semua field wajib diisi.');
      return;
    }

    if (trimmedName.length < 2) {
      setFormError('Nama produk minimal 2 karakter.');
      return;
    }

    if (trimmedName.length > 100) {
      setFormError('Nama produk maksimal 100 karakter.');
      return;
    }

    if (hargaRaw.startsWith('-')) {
      setFormError('Harga jual tidak boleh minus.');
      return;
    }

    if (!/^\d+$/.test(hargaRaw)) {
      setFormError('Harga jual harus berupa angka bulat yang valid.');
      return;
    }

    const harga = Number.parseInt(hargaRaw, 10);
    if (!Number.isFinite(harga) || harga < 1) {
      setFormError('Harga jual minimal Rp 1.');
      return;
    }
    if (harga > 999999999) {
      setFormError('Harga jual maksimal Rp 999.999.999.');
      return;
    }

    if (stokRaw.startsWith('-')) {
      setFormError('Stok tidak boleh minus.');
      return;
    }

    if (!/^\d+$/.test(stokRaw)) {
      setFormError('Stok harus berupa angka bulat yang valid.');
      return;
    }

    const stok = Number.parseInt(stokRaw, 10);
    if (!Number.isFinite(stok) || stok < 1) {
      setFormError('Stok minimal 1.');
      return;
    }
    if (stok > 2147483647) {
      setFormError('Jumlah stok terlalu besar.');
      return;
    }

    if (trimmedDesc.length > 255) {
      setFormError('Deskripsi maksimal 255 karakter.');
      return;
    }

    setFormError(null);
    setSubmitting(true);

    const payload = {
      nama_barang: trimmedName,
      kategori,
      specs: '',
      deskripsi_barang: trimmedDesc,
      harga_jual: harga,
      stok,
      satuan,
      image_url: trimmedImage,
    };

    try {
      if (editingId) {
        await api.patch(`/products/${editingId}`, payload);
        showToast(`Produk "${trimmedName}" berhasil diperbarui.`);
      } else {
        await api.post('/products', payload);
        showToast(`Produk "${trimmedName}" berhasil ditambahkan ke katalog.`);
      }
      setIsModalOpen(false);
      await fetchProducts();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || 'Gagal menyimpan produk.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleProductActive = async (item: ProductDto) => {
    const currentlyActive = item.is_active !== false;
    setTogglingId(item.id);
    try {
      await api.patch(`/products/${item.id}`, { is_active: !currentlyActive });
      showToast(
        !currentlyActive
          ? `Produk "${item.nama_barang}" diaktifkan kembali.`
          : `Produk "${item.nama_barang}" dinonaktifkan dari katalog.`
      );
      await fetchProducts();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal mengubah status produk.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleUpdateOrderStatus = async (order: ProductOrderDto, nextStatus: OrderStatus) => {
    setUpdatingOrderId(order.id);
    try {
      await api.patch(`/products/orders/${order.id}/status`, { status: nextStatus });
      showToast(
        nextStatus === 'selesai'
          ? `Pesanan ${order.order_code} ditandai selesai.`
          : `Pesanan ${order.order_code} dibatalkan dan stok dikembalikan.`
      );
      await Promise.all([fetchOrders(), fetchProducts()]);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal memperbarui status pesanan.', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesCategory = categoryProductFilter === 'all' || p.kategori === categoryProductFilter;
    const q = searchProduct.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.nama_barang.toLowerCase().includes(q) ||
      (CATEGORY_LABELS[p.kategori] || '').toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const resetOrderFilters = () => {
    setOrderSearch('');
    setOrderStatusFilter('all');
    setOrderCategoryFilter('all');
    setOrderStartDate('');
    setOrderEndDate('');
    setOrderPage(1);
  };

  const hasActiveOrderFilter =
    Boolean(orderSearch.trim()) ||
    orderStatusFilter !== 'all' ||
    orderCategoryFilter !== 'all' ||
    Boolean(orderStartDate) ||
    Boolean(orderEndDate);

  const startItem = orderTotal === 0 ? 0 : (orderPage - 1) * ORDERS_PER_PAGE + 1;
  const endItem = Math.min(orderPage * ORDERS_PER_PAGE, orderTotal);

  return (
    <div className="space-y-8 pb-10">
      {toast && (
        <div
          className={`fixed bottom-6 right-8 px-5 py-3.5 rounded-2xl border shadow-2xl font-headline text-xs font-bold uppercase tracking-wider z-50 flex items-center gap-3 backdrop-blur-md animate-fadeSlide ${toast.type === 'error'
            ? 'bg-[#2a1b1b]/95 border-rose-500/40 text-rose-200'
            : 'bg-[#1c2432]/95 border-[#a7c9f8]/40 text-white'
            }`}
        >
          <span
            className={`material-symbols-outlined text-[20px] ${toast.type === 'error' ? 'text-rose-400' : 'text-[#a7c9f8]'
              }`}
          >
            {toast.type === 'error' ? 'error' : 'check_circle'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            MASTER PRODUK &amp; KEMITRAAN
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            PRODUK &amp; RESELLER
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#18212c] border border-white/15 p-1 shadow-sm">
            {[
              { id: 'katalog', label: 'Katalog & Pesanan' },
              { id: 'reseller', label: 'Reseller & Mitra' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setProdukSubTab(t.id as any)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer transition-all ${
                  produkSubTab === t.id ? 'bg-white text-neutral-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {produkSubTab === 'katalog' && canManage && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 hover:shadow-[0_10px_25px_rgba(0,0,0,0.35)] hover:scale-[1.02] active:scale-95 transition-all duration-200 flex items-center gap-1.5 self-start sm:self-auto"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Tambah Produk</span>
            </button>
          )}
        </div>
      </div>

      {produkSubTab !== 'katalog' && (
        <AdminSupplierResellerSection
          mode="reseller"
          products={products}
          onStockChanged={fetchProducts}
        />
      )}

      {produkSubTab === 'katalog' && (
      <>

      {/* SECTION 1: DAFTAR PRODUK */}
      <div className="relative rounded-2xl p-6 sm:p-7 shadow-2xl overflow-hidden metallic-glass bg-[#1c2432]/95 border border-white/20 transition-all duration-300 hover:border-[#a7c9f8]/40">
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#232d3b] border border-white/15 flex items-center justify-center text-[#a7c9f8] shadow-sm">
              <span className="material-symbols-outlined text-[19px]">inventory_2</span>
            </div>
            <div>
              <span className="font-headline text-[10px] uppercase tracking-widest text-[#9cb4cc] font-bold block">
                KATALOG SHOP CUSTOMER
              </span>
              <h2 className="font-headline font-black text-sm text-white tracking-wide">
                DAFTAR PRODUK ({filteredProducts.length})
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#131922] border border-white/10">
              {(['all', 'styling', 'care', 'tools'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryProductFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-headline font-bold uppercase tracking-wider transition-all cursor-pointer ${categoryProductFilter === cat
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                    }`}
                >
                  {cat === 'all' ? 'Semua' : cat === 'care' ? 'Hair Care' : cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#131922] border border-white/10 text-xs text-slate-300 w-full sm:w-56 shadow-inner focus-within:border-[#a7c9f8] transition-all">
              <span className="material-symbols-outlined text-slate-400 text-[18px]">search</span>
              <input
                type="text"
                value={searchProduct}
                onChange={(e) => setSearchProduct(e.target.value)}
                placeholder="Cari produk..."
                className="bg-transparent border-none outline-none text-xs w-full text-white placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="text-[11px] font-headline uppercase tracking-wider text-[#9cb4cc] border-b border-white/10">
                <th className="py-3 px-4 font-bold">NAMA PRODUK</th>
                <th className="py-3 px-4 font-bold text-center">STOK TERSEDIA</th>
                <th className="py-3 px-4 font-bold text-right">HARGA JUAL (RP)</th>
                {canManage && <th className="py-3 px-4 font-bold text-right">AKSI</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loadingProducts ? (
                <tr>
                  <td colSpan={canManage ? 4 : 3} className="py-8 text-center text-slate-400 text-xs">
                    Memuat data produk...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 4 : 3} className="py-8 text-center text-slate-400 text-xs">
                    Belum ada produk yang cocok.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const isLowOrOut = p.stok <= 0 || p.stok < 5;
                  const productImage = resolveProductImage(p.nama_barang, p.image_url);
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-white/10 hover:shadow-inner transition-all duration-150 group/row"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {productImage ? (
                            <div className="w-10 h-10 rounded-lg bg-white border border-white/10 p-1 flex items-center justify-center shrink-0">
                              <img
                                src={productImage}
                                alt={p.nama_barang}
                                className="w-full h-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-[#131922] border border-white/10 flex items-center justify-center shrink-0 text-slate-500">
                              <span className="material-symbols-outlined text-[18px]">inventory_2</span>
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-headline font-bold text-sm text-white group-hover/row:text-[#a7c9f8] transition-colors">
                                {p.nama_barang}
                              </span>
                              {p.is_active === false && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-700/80 border border-white/15 text-[9px] font-headline font-black uppercase text-slate-300">
                                  NONAKTIF
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {CATEGORY_LABELS[p.kategori] || p.kategori}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-3 py-1 rounded-full font-headline font-black tabular-nums text-[11px] border ${isLowOrOut
                            ? 'bg-[#2a1b1b] text-rose-300 border-rose-500/30 shadow-[0_0_8px_rgba(244,63,94,0.15)]'
                            : 'bg-[#131922] text-[#a7c9f8] border-white/10'
                            }`}
                        >
                          {p.stok} {p.satuan}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-headline font-black text-sm text-white tabular-nums">
                          Rp {p.harga_jual.toLocaleString('id-ID')}
                        </span>
                      </td>
                      {canManage && (() => {
                        const isActive = p.is_active !== false;
                        return (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                title="Edit Produk"
                                aria-label={`Edit ${p.nama_barang}`}
                                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all cursor-pointer active:scale-95"
                              >
                                <span className="material-symbols-outlined text-[17px]">edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={togglingId === p.id}
                                onClick={() => handleToggleProductActive(p)}
                                title={isActive ? 'Nonaktifkan Produk' : 'Aktifkan Produk'}
                                aria-label={`${isActive ? 'Nonaktifkan' : 'Aktifkan'} ${p.nama_barang}`}
                                className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isActive
                                    ? 'bg-white/10 hover:bg-[#9e3546]/35 border-white/10 hover:border-[#c97885]/40 text-slate-300 hover:text-[#f0c4cb]'
                                    : 'bg-white/10 hover:bg-emerald-500/25 border-white/10 hover:border-emerald-400/40 text-slate-300 hover:text-emerald-200'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[17px]">
                                  {isActive ? 'block' : 'check_circle'}
                                </span>
                              </button>
                            </div>
                          </td>
                        );
                      })()}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: REKAP PESANAN PRODUK MASUK */}
      <div className="relative rounded-2xl p-6 sm:p-7 shadow-2xl overflow-hidden metallic-glass bg-[#1c2432]/95 border border-white/20 transition-all duration-300 hover:border-[#a7c9f8]/40 space-y-5">
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#a7c9f8]/40 to-transparent pointer-events-none" />

        {/* Section Title + Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#232d3b] border border-white/15 flex items-center justify-center text-[#a7c9f8] shadow-sm">
              <span className="material-symbols-outlined text-[19px]">receipt_long</span>
            </div>
            <div>
              <span className="font-headline text-[10px] uppercase tracking-widest text-[#9cb4cc] font-bold block">
                REKAP TRANSAKSI CUSTOMER
              </span>
              <h2 className="font-headline font-black text-sm text-white tracking-wide">
                PESANAN PRODUK MASUK ({orderTotal})
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleDownloadOrdersCsv}
              disabled={loadingOrders || orders.length === 0}
              className="px-3.5 py-2 rounded-xl bg-[#131922] border border-white/15 text-slate-200 hover:text-white hover:border-[#a7c9f8]/40 text-xs font-headline font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>Download CSV</span>
            </button>
            <button
              type="button"
              onClick={fetchOrders}
              className="px-3.5 py-2 rounded-xl bg-[#131922] border border-white/15 text-slate-300 hover:text-white hover:border-[#a7c9f8]/40 text-xs font-headline font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#131922] border border-white/10 p-3.5">
            <span className="block text-[10px] font-headline uppercase tracking-wider text-slate-400 font-bold">
              Total Pesanan
            </span>
            <span className="text-xl font-headline font-black text-white tabular-nums mt-1 block">
              {orderSummary.totalOrders}
            </span>
          </div>
          <div className="rounded-xl bg-[#131922] border border-white/10 p-3.5">
            <span className="block text-[10px] font-headline uppercase tracking-wider text-[#9cb4cc] font-bold">
              Menunggu Studio
            </span>
            <span className="text-xl font-headline font-black text-[#b8cce0] tabular-nums mt-1 block">
              {orderSummary.pendingCount}
            </span>
          </div>
          <div className="rounded-xl bg-[#131922] border border-white/10 p-3.5">
            <span className="block text-[10px] font-headline uppercase tracking-wider text-slate-400 font-bold">
              Unit Terpesan
            </span>
            <span className="text-xl font-headline font-black text-[#a7c9f8] tabular-nums mt-1 block">
              {orderSummary.totalQty} Pcs
            </span>
          </div>
          <div className="rounded-xl bg-[#131922] border border-white/10 p-3.5">
            <span className="block text-[10px] font-headline uppercase tracking-wider text-slate-400 font-bold">
              Nilai Pesanan Aktif
            </span>
            <span className="text-lg sm:text-xl font-headline font-black text-emerald-300 tabular-nums mt-1 block">
              Rp {orderSummary.totalRevenue.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Filter & Searchbar Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Searchbar */}
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#131922] border border-white/10 text-xs text-slate-300 w-full sm:w-64 shadow-inner focus-within:border-[#a7c9f8] transition-all">
              <span className="material-symbols-outlined text-slate-400 text-[18px]">search</span>
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setOrderPage(1);
                }}
                placeholder="Cari kode, customer, atau produk..."
                className="bg-transparent border-none outline-none text-xs w-full text-white placeholder:text-slate-500"
              />
            </div>

            {/* Filter Status */}
            <select
              value={orderStatusFilter}
              onChange={(e) => {
                setOrderStatusFilter(e.target.value as 'all' | OrderStatus);
                setOrderPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#131922] border border-white/10 text-xs text-white font-headline font-bold outline-none focus:border-[#a7c9f8] cursor-pointer"
              aria-label="Filter status pesanan"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Menunggu Studio</option>
              <option value="selesai">Selesai</option>
              <option value="dibatalkan">Dibatalkan</option>
            </select>

            {/* Filter Kategori */}
            <select
              value={orderCategoryFilter}
              onChange={(e) => {
                setOrderCategoryFilter(e.target.value as 'all' | ProductCategory);
                setOrderPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#131922] border border-white/10 text-xs text-white font-headline font-bold outline-none focus:border-[#a7c9f8] cursor-pointer"
              aria-label="Filter kategori produk pesanan"
            >
              <option value="all">Semua Kategori</option>
              <option value="styling">Styling &amp; Pomade</option>
              <option value="care">Hair Care</option>
              <option value="tools">Alat &amp; Tools</option>
            </select>
          </div>

          {/* Date Range Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={orderStartDate}
              onChange={(e) => {
                setOrderStartDate(e.target.value);
                setOrderPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#131922] border border-white/10 text-xs text-white outline-none focus:border-[#a7c9f8]"
              title="Dari tanggal"
            />
            <span className="text-slate-400 text-xs font-bold">–</span>
            <input
              type="date"
              value={orderEndDate}
              onChange={(e) => {
                setOrderEndDate(e.target.value);
                setOrderPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#131922] border border-white/10 text-xs text-white outline-none focus:border-[#a7c9f8]"
              title="Sampai tanggal"
            />
            {hasActiveOrderFilter && (
              <button
                type="button"
                onClick={resetOrderFilters}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-headline font-bold text-slate-200 cursor-pointer transition-colors"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="text-[11px] font-headline uppercase tracking-wider text-[#9cb4cc] border-b border-white/10">
                <th className="py-3 px-4 font-bold">KODE &amp; WAKTU</th>
                <th className="py-3 px-4 font-bold">CUSTOMER</th>
                <th className="py-3 px-4 font-bold">PRODUK</th>
                <th className="py-3 px-4 font-bold text-center">QTY</th>
                <th className="py-3 px-4 font-bold text-right">TOTAL HARGA</th>
                <th className="py-3 px-4 font-bold text-center">STATUS</th>
                {canManage && <th className="py-3 px-4 font-bold text-right">KONFIRMASI / AKSI</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loadingOrders ? (
                <tr>
                  <td colSpan={canManage ? 7 : 6} className="py-8 text-center text-slate-400 text-xs">
                    Memuat rekap pesanan produk...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 7 : 6} className="py-10 text-center text-slate-400 text-xs">
                    Belum ada pesanan produk masuk sesuai filter.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
                  return (
                    <tr key={order.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-headline font-black text-xs text-[#a7c9f8] tabular-nums">
                          {order.order_code}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatTanggalWaktu(order.created_at)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-headline font-bold text-xs text-white">
                          {order.customer_name}
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {order.customer_phone || '-'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-headline font-bold text-xs text-white">
                          {order.nama_barang}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {CATEGORY_LABELS[order.kategori] || order.kategori}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-full bg-[#131922] border border-white/10 font-headline font-black text-white tabular-nums">
                          {order.qty}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-headline font-black text-xs text-white tabular-nums">
                          Rp {order.total_harga.toLocaleString('id-ID')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-headline text-[10px] font-bold uppercase tracking-wider ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3.5 px-4 text-right">
                          {order.status === 'pending' ? (
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <button
                                type="button"
                                disabled={updatingOrderId === order.id}
                                onClick={() => handleUpdateOrderStatus(order, 'selesai')}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-200 font-headline text-[10px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                                title="Tandai pesanan selesai"
                              >
                                Selesai
                              </button>
                              <button
                                type="button"
                                disabled={updatingOrderId === order.id}
                                onClick={() => handleUpdateOrderStatus(order, 'dibatalkan')}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 font-headline text-[10px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                                title="Batalkan pesanan"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="text-right space-y-0.5">
                              <div className="text-[11px] font-headline font-bold text-[#9cb4cc]">
                                {order.confirmed_by_name
                                  ? `${order.confirmed_by_name}${order.confirmed_by_role ? ` (${order.confirmed_by_role})` : ''}`
                                  : 'Final'}
                              </div>
                              {order.confirmed_at && (
                                <div className="text-[10px] text-slate-400 tabular-nums">
                                  {formatTanggalWaktu(order.confirmed_at)}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Menampilkan <strong className="text-white">{startItem}</strong> –{' '}
            <strong className="text-white">{endItem}</strong> dari{' '}
            <strong className="text-white">{orderTotal}</strong> pesanan
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={orderPage <= 1}
              onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg bg-[#131922] border border-white/15 text-xs font-headline font-bold text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[15px]">arrow_back</span>
              <span>Prev</span>
            </button>

            {Array.from({ length: orderTotalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setOrderPage(pageNum)}
                className={`w-8 h-8 rounded-lg text-xs font-headline font-bold transition-all cursor-pointer ${orderPage === pageNum
                  ? 'bg-white text-neutral-900 font-black shadow-sm'
                  : 'bg-[#131922] border border-white/10 text-slate-300 hover:text-white'
                  }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              type="button"
              disabled={orderPage >= orderTotalPages}
              onClick={() => setOrderPage((p) => Math.min(orderTotalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg bg-[#131922] border border-white/15 text-xs font-headline font-bold text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
            >
              <span>Next</span>
              <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit Produk (Admin Only) */}
      {canManage && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#1c2432] border border-white/20 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between pb-3 border-b border-white/10">
              <div>
                <span className="font-headline text-[10px] uppercase tracking-wider text-[#a7c9f8] font-bold block">
                  {editingId ? 'EDIT PRODUK' : 'TAMBAH PRODUK BARU'}
                </span>
                <h3 className="font-headline font-black text-sm text-white">
                  {editingId ? 'Perbarui Data Produk' : 'Registrasi Produk ke Katalog'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer p-1"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {formError && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-300 text-xs">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] shrink-0">
                  !
                </span>
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProduct} noValidate className="space-y-4">
              <div>
                <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                  NAMA PRODUK *
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={form.nama_barang}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, nama_barang: e.target.value }));
                    if (formError) setFormError(null);
                  }}
                  onKeyDown={(e) => handleFieldEnter(e, categorySelectRef)}
                  placeholder="Contoh: Pomade Studio Cukur"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white border border-white/10 outline-none focus:border-[#a7c9f8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    KATEGORI *
                  </label>
                  <select
                    ref={categorySelectRef}
                    value={form.kategori}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, kategori: e.target.value as '' | ProductCategory }));
                      if (formError) setFormError(null);
                    }}
                    onKeyDown={(e) => handleFieldEnter(e, priceInputRef)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white border border-white/10 outline-none focus:border-[#a7c9f8] cursor-pointer"
                  >
                    <option value="">-- Pilih Kategori --</option>
                    <option value="styling">Styling &amp; Pomade</option>
                    <option value="care">Hair Care</option>
                    <option value="tools">Alat &amp; Shaving Tools</option>
                  </select>
                </div>

                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    HARGA JUAL (RP) *
                  </label>
                  <input
                    ref={priceInputRef}
                    type="text"
                    inputMode="numeric"
                    value={form.harga_jual}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, harga_jual: e.target.value }));
                      if (formError) setFormError(null);
                    }}
                    onKeyDown={(e) => handleFieldEnter(e, stockInputRef)}
                    placeholder="Contoh: 85000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs font-bold text-white tabular-nums border border-white/10 outline-none focus:border-[#a7c9f8] placeholder:font-normal placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    STOK *
                  </label>
                  <input
                    ref={stockInputRef}
                    type="text"
                    inputMode="numeric"
                    value={form.stok}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, stok: e.target.value }));
                      if (formError) setFormError(null);
                    }}
                    onKeyDown={(e) => handleFieldEnter(e, unitSelectRef)}
                    placeholder="Contoh: 12"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs font-bold text-white tabular-nums border border-white/10 outline-none focus:border-[#a7c9f8] placeholder:font-normal placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    SATUAN *
                  </label>
                  <select
                    ref={unitSelectRef}
                    value={form.satuan}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, satuan: e.target.value }));
                      if (formError) setFormError(null);
                    }}
                    onKeyDown={(e) => handleFieldEnter(e, imageInputRef)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white border border-white/10 outline-none focus:border-[#a7c9f8] cursor-pointer"
                  >
                    <option value="">-- Pilih Satuan --</option>
                    {[...UNIT_OPTIONS, ...(form.satuan && !UNIT_OPTIONS.includes(form.satuan) ? [form.satuan] : [])].map(
                      (unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                  FOTO PRODUK *
                </label>
                <div className="flex items-center gap-2.5">
                  {form.image_url ? (
                    <div className="w-11 h-11 rounded-xl bg-white border border-white/15 p-1 flex items-center justify-center shrink-0">
                      <img
                        src={form.image_url}
                        alt="Preview produk"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-[#131922] border border-white/10 flex items-center justify-center shrink-0 text-slate-500">
                      <span className="material-symbols-outlined text-[18px]">image</span>
                    </div>
                  )}
                  <input
                    ref={imageInputRef}
                    type="text"
                    value={form.image_url.startsWith('data:') ? 'Foto diupload dari perangkat' : form.image_url}
                    readOnly={form.image_url.startsWith('data:')}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, image_url: e.target.value }));
                      if (formError) setFormError(null);
                    }}
                    onKeyDown={(e) => handleFieldEnter(e, descInputRef)}
                    placeholder="Pilih file atau masukkan URL foto..."
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white border border-white/10 outline-none focus:border-[#a7c9f8]"
                  />
                  <input
                    ref={imageFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => imageFileInputRef.current?.click()}
                    className="px-3 py-2.5 rounded-xl bg-[#232d3b] hover:bg-[#2d3a4c] border border-white/15 text-xs font-headline font-bold text-[#a7c9f8] cursor-pointer shrink-0 transition-colors"
                  >
                    Upload Foto
                  </button>
                  {form.image_url && (
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, image_url: '' }))}
                      className="p-2 rounded-xl bg-[#131922] border border-white/10 text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                      title="Hapus foto"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                  DESKRIPSI *
                </label>
                <input
                  ref={descInputRef}
                  type="text"
                  value={form.deskripsi_barang}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, deskripsi_barang: e.target.value }));
                    if (formError) setFormError(null);
                  }}
                  onKeyDown={(e) => handleFieldEnter(e)}
                  placeholder="Contoh: Styling harian rapi dengan hold kuat dan kilau natural."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white border border-white/10 outline-none focus:border-[#a7c9f8]"
                />
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-headline font-bold uppercase text-slate-400 hover:text-white cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-white text-neutral-900 font-headline text-xs uppercase tracking-wider font-black hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {editingId ? 'save' : 'add'}
                  </span>
                  <span>{submitting ? 'MENYIMPAN...' : editingId ? 'SIMPAN PERUBAHAN' : 'TAMBAH PRODUK'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
