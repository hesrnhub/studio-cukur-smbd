import { useEffect, useState } from 'react';
import api from '../../services/api';
import { resolveProductImage } from '../../lib/produkImage';

type ProductCategory = 'styling' | 'care' | 'tools';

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
  tersedia: boolean;
}

interface ProductItem {
  id: string;
  name: string;
  category: ProductCategory;
  categoryLabel: string;
  stock: number;
  satuan: string;
  specs: string;
  desc: string;
  price: number;
  imageUrl: string;
}

const CATEGORY_LABEL_MAP: Record<ProductCategory, string> = {
  styling: 'STYLING HAIRCUT',
  care: 'HAIR CARE',
  tools: 'TOOLS',
};

const ITEMS_PER_PAGE = 6;

const mapDtoToProduct = (item: ProductDto): ProductItem => {
  const category: ProductCategory =
    item.kategori === 'care' || item.kategori === 'tools' ? item.kategori : 'styling';
  return {
    id: item.id,
    name: item.nama_barang,
    category,
    categoryLabel: CATEGORY_LABEL_MAP[category],
    stock: Number(item.stok ?? 0),
    satuan: item.satuan || 'Pcs',
    specs: item.specs || 'Official Studio Product',
    desc: item.deskripsi_barang || 'Produk resmi perawatan rambut Studio Cukur.',
    price: Number(item.harga_jual ?? 0),
    imageUrl: resolveProductImage(item.nama_barang, item.image_url),
  };
};

export default function CustomerShopView() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | ProductCategory>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [orderToast, setOrderToast] = useState<{ name: string; qty: number; code?: string } | null>(null);
  const [errorToast, setErrorToast] = useState<{ name: string; message: string } | null>(null);
  const [confirmProduct, setConfirmProduct] = useState<ProductItem | null>(null);
  const [orderQty, setOrderQty] = useState(1);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const res = await api.get<{ data: ProductDto[] }>('/products');
        if (!active) return;
        setProducts((res.data?.data || []).map(mapDtoToProduct));
      } catch (err) {
        console.error('Failed to load products:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProducts();
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts =
    filter === 'all' ? products : products.filter((p) => p.category === filter);

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const paginatedProducts = filteredProducts.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handleFilterChange = (newFilter: 'all' | ProductCategory) => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const handleOrder = (product: ProductItem) => {
    if (product.stock <= 0) {
      setErrorToast({
        name: product.name,
        message: `Stok produk "${product.name}" saat ini habis (0). Pesanan tidak dapat diproses.`,
      });
      setTimeout(() => {
        setErrorToast(null);
      }, 4000);
      return;
    }

    setOrderQty(1);
    setOrderError(null);
    setConfirmProduct(product);
  };

  const handleConfirmOrder = async () => {
    if (!confirmProduct || submittingOrder) return;
    setOrderError(null);
    if (!Number.isInteger(orderQty) || orderQty < 1) {
      setOrderError('Jumlah pesanan minimal 1 unit.');
      return;
    }
    if (orderQty > confirmProduct.stock) {
      setOrderError(`Jumlah pesanan melebihi stok tersedia (${confirmProduct.stock}).`);
      return;
    }
    setSubmittingOrder(true);
    try {
      const res = await api.post<{
        data: {
          order: { order_code: string };
          product: ProductDto;
        };
      }>('/products/orders', {
        product_id: confirmProduct.id,
        qty: orderQty,
      });

      const updatedProduct = res.data?.data?.product;
      const orderCode = res.data?.data?.order?.order_code;
      if (updatedProduct) {
        setProducts((prev) =>
          prev.map((item) => (item.id === updatedProduct.id ? mapDtoToProduct(updatedProduct) : item))
        );
      }

      const confirmed = { name: confirmProduct.name, qty: orderQty, code: orderCode };
      setConfirmProduct(null);
      setOrderToast(confirmed);
      setTimeout(() => {
        setOrderToast(null);
      }, 4000);
    } catch (err: any) {
      const status = err?.response?.status;
      const message =
        status === 401
          ? 'Silakan login dengan akun Customer terlebih dahulu untuk memesan produk.'
          : status === 403
          ? 'Khusus akun Customer yang dapat memesan produk. Silakan login menggunakan akun Customer.'
          : err?.response?.data?.message || 'Gagal membuat pesanan produk. Silakan coba lagi.';
      setOrderError(message);
      setErrorToast({
        name: confirmProduct.name,
        message,
      });
      setTimeout(() => {
        setErrorToast(null);
      }, 4000);
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 bg-transparent flex-grow overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8 pb-28 sm:pb-16 min-w-0">
        {/* Error Toast Notification (Stok Habis - Soft & Metallic) */}
        {errorToast && (
          <div className="fixed top-24 right-4 z-[70] max-w-md p-4 rounded-2xl bg-[#1d232e]/98 border border-[#a87f87]/40 shadow-[0_20px_45px_rgba(0,0,0,0.5),0_0_20px_rgba(168,127,135,0.15)] animate-fadeSlide flex items-start gap-3 backdrop-blur-md">
            <span className="material-symbols-outlined text-[#d6a5ab] text-2xl shrink-0 mt-0.5">info</span>
            <div className="space-y-0.5">
              <p className="font-headline font-black text-xs text-white uppercase tracking-wider">
                Produk Tidak Tersedia
              </p>
              <p className="font-body text-xs text-slate-300 leading-relaxed">
                {errorToast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="text-slate-400 hover:text-white ml-auto cursor-pointer p-0.5"
              aria-label="Tutup notifikasi"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        )}

        {/* Success Toast Notification */}
        {orderToast && (
          <div className="fixed top-24 right-4 z-[70] max-w-md p-4 rounded-2xl bg-[#18212c] border border-[#7b92ad]/40 shadow-2xl animate-fadeSlide flex items-center gap-3">
            <span className="material-symbols-outlined text-[#9cb4cc] text-2xl">check_circle</span>
            <div>
              <p className="font-headline font-black text-xs text-white uppercase tracking-wider">
                Pesanan Ditambahkan!
              </p>
              <p className="font-body text-xs text-slate-300">
                <span className="text-[#9cb4cc] font-semibold">
                  {orderToast.qty}x {orderToast.name}
                </span>{' '}
                berhasil dipesan{orderToast.code ? ` (${orderToast.code})` : ''}. Bayar langsung saat ke studio.
              </p>
            </div>
          </div>
        )}

        {/* PAGE HEADER (ON LIGHT METALLIC BACKGROUND) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-5 pb-3 sm:pb-4 border-b border-black/10">
          <div className="space-y-1 sm:space-y-1.5">
            <span className="block text-xs font-bold uppercase tracking-widest text-slate-700 font-headline">
              PRODUK RESMI
            </span>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              PRODUK
            </h1>
            <p className="font-body text-xs sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Pesan produk perawatan rambut &amp; styling resmi Studio Cukur. Pembayaran cash/QRIS langsung di studio.
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-xl bg-[#18212c]/90 border border-white/15 self-start sm:self-auto overflow-x-auto max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shrink-0 shadow-md backdrop-blur-sm">
            <button
              type="button"
              onClick={() => handleFilterChange('all')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-headline font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer hover:scale-[1.03] active:scale-95 whitespace-nowrap shrink-0 ${filter === 'all'
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange('styling')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-headline font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer hover:scale-[1.03] active:scale-95 whitespace-nowrap shrink-0 ${filter === 'styling'
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
            >
              Styling
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange('care')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-headline font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer hover:scale-[1.03] active:scale-95 whitespace-nowrap shrink-0 ${filter === 'care'
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
            >
              Hair Care
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange('tools')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-headline font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer hover:scale-[1.03] active:scale-95 whitespace-nowrap shrink-0 ${filter === 'tools'
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
            >
              Tools
            </button>
          </div>
        </div>

        {/* MAIN PRODUCT CATALOG GRID */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-cardFadeIn rounded-xl sm:rounded-2xl bg-[#1c2432]/85 border border-white/15 p-4 sm:p-6 h-56 animate-pulse"
              />
            ))}
          </div>
        ) : paginatedProducts.length === 0 ? (
          <div className="animate-cardFadeIn rounded-2xl bg-[#1c2432]/95 border border-white/20 p-10 text-center shadow-2xl">
            <span className="material-symbols-outlined text-4xl text-[#9cb4cc] mb-2">inventory_2</span>
            <p className="font-headline font-bold text-sm text-white uppercase tracking-wider">
              Belum Ada Produk di Kategori Ini
            </p>
            <p className="font-body text-xs text-slate-400 mt-1">
              Silakan pilih kategori lain untuk melihat produk resmi Studio Cukur.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
            {paginatedProducts.map((p) => (
              <article
                key={p.id}
                className="animate-cardFadeIn metallic-glass group relative flex flex-col justify-between rounded-xl sm:rounded-2xl shadow-2xl transition-all duration-300 ease-out p-3.5 sm:p-6 hover:-translate-y-1 hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_18px_36px_rgba(0,0,0,0.4),0_0_16px_rgba(155,183,212,0.16)] bg-[#1c2432]/95 border border-white/20 overflow-hidden"
              >
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#7b92ad]/60 to-transparent" />
                <div className="space-y-2.5 sm:space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 sm:px-2.5 py-0.5 text-[9px] sm:text-[10px] font-label font-bold uppercase tracking-wider rounded-md bg-[#50667f]/30 text-[#9cb4cc] border border-[#7b92ad]/40 transition-transform duration-300 group-hover:scale-105">
                      {p.categoryLabel}
                    </span>
                    <span
                      className={`px-2 sm:px-2.5 py-0.5 text-[9px] sm:text-[10px] font-label font-bold uppercase tracking-wider rounded-md ${p.stock > 0
                        ? 'bg-[#141b25] text-slate-300 border border-white/10'
                        : 'bg-[#141b25] text-[#9cb4cc] border border-white/10'
                        }`}
                    >
                      STOK: {p.stock}
                    </span>
                  </div>

                  {p.imageUrl && (
                    <div className="group/img w-full h-44 sm:h-52 rounded-xl bg-white border border-white/10 overflow-hidden flex items-center justify-center p-3 shadow-inner">
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-full h-full object-contain transition-transform duration-300 ease-out group-hover/img:scale-105"
                        loading="lazy"
                      />
                    </div>
                  )}

                  <div className="space-y-1 sm:space-y-1.5">
                    <h2 className="text-xs sm:text-base font-headline font-black text-white group-hover:text-blue-100 transition-colors">
                      {p.name}
                    </h2>
                    <p className="text-[11px] sm:text-xs font-body text-slate-300 leading-relaxed pt-0.5 sm:pt-1">
                      {p.desc}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 sm:pt-5 mt-2.5 sm:mt-4 border-t border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[9px] sm:text-[10px] font-label text-slate-400 uppercase tracking-wider block font-bold">
                      Harga
                    </span>
                    <span className="text-sm sm:text-lg font-headline font-black text-[#9cb4cc] tabular-nums block transition-transform duration-300 ease-out group-hover:scale-105 group-hover:text-blue-300">
                      Rp {p.price.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOrder(p)}
                    className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl flex items-center gap-1.5 shadow-sm hover:scale-[1.03] active:scale-95 transition-all duration-200 cursor-pointer text-[10px] sm:text-xs font-headline uppercase tracking-wider font-bold ${
                      p.stock > 0
                        ? 'bg-white text-neutral-900 hover:bg-slate-200'
                        : 'bg-[#1d2634] hover:bg-[#253245] border border-[#7b92ad]/40 text-[#9cb4cc] hover:text-white'
                    }`}
                    title={p.stock > 0 ? 'Pesan produk' : 'Cek ketersediaan produk'}
                  >
                    <span
                      className={`material-symbols-outlined text-sm font-bold ${
                        p.stock > 0 ? 'text-neutral-900' : 'text-[#9cb4cc]'
                      }`}
                    >
                      shopping_bag
                    </span>
                    <span>{p.stock > 0 ? 'Pesan' : 'Stok Habis'}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="pt-4 sm:pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-black/10">
            <span className="font-body text-xs text-slate-600 font-medium">
              Menampilkan <strong className="text-neutral-900 font-bold">{startIndex + 1}</strong> –{' '}
              <strong className="text-neutral-900 font-bold">
                {Math.min(startIndex + ITEMS_PER_PAGE, filteredProducts.length)}
              </strong>{' '}
              dari <strong className="text-neutral-900 font-bold">{filteredProducts.length}</strong> produk
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCurrentPage((p) => Math.max(p - 1, 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={safeCurrentPage === 1}
                className="px-3.5 py-2 rounded-xl bg-[#18212c]/90 border border-white/15 text-slate-300 hover:text-white hover:border-slate-300/40 text-xs font-headline font-bold flex items-center gap-1.5 transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                aria-label="Halaman sebelumnya"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                <span className="hidden sm:inline">Prev</span>
              </button>

              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => {
                      setCurrentPage(page);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`w-9 h-9 rounded-xl text-xs font-headline font-bold transition-all duration-200 cursor-pointer flex items-center justify-center ${safeCurrentPage === page
                      ? 'bg-white text-neutral-900 shadow-md font-black'
                      : 'bg-[#18212c]/90 border border-white/15 text-slate-300 hover:text-white hover:border-slate-300/40 active:scale-95'
                      }`}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setCurrentPage((p) => Math.min(p + 1, totalPages));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={safeCurrentPage === totalPages}
                className="px-3.5 py-2 rounded-xl bg-[#18212c]/90 border border-white/15 text-slate-300 hover:text-white hover:border-slate-300/40 text-xs font-headline font-bold flex items-center gap-1.5 transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                aria-label="Halaman berikutnya"
              >
                <span className="hidden sm:inline">Next</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pop-up Konfirmasi Pesan Produk */}
      {confirmProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn"
          onClick={() => setConfirmProduct(null)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 shadow-2xl p-6 space-y-5 animate-fadeSlide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-white/10">
              <div>
                <span className="font-headline text-[10px] uppercase tracking-widest text-[#9cb4cc] font-bold block">
                  KONFIRMASI PESANAN
                </span>
                <h3 className="font-headline font-black text-base text-white">
                  Pesan Produk Studio
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmProduct(null)}
                className="text-slate-400 hover:text-white cursor-pointer p-1"
                aria-label="Tutup pop-up"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#131922] border border-white/10 space-y-2.5">
                <div className="flex items-start gap-3">
                  {confirmProduct.imageUrl && (
                    <div className="w-16 h-16 rounded-xl bg-white border border-white/10 p-1.5 flex items-center justify-center shrink-0">
                      <img
                        src={confirmProduct.imageUrl}
                        alt={confirmProduct.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 text-[10px] font-label font-bold uppercase tracking-wider rounded-md bg-[#50667f]/30 text-[#9cb4cc] border border-[#7b92ad]/40">
                        {confirmProduct.categoryLabel}
                      </span>
                      <span className="text-[11px] font-headline font-bold text-slate-300">
                        Tersedia: {confirmProduct.stock} {confirmProduct.satuan}
                      </span>
                    </div>
                    <p className="font-headline font-black text-sm text-white">
                      {confirmProduct.name}
                    </p>
                  </div>
                </div>
                <p className="font-body text-xs text-slate-300 leading-relaxed">
                  {confirmProduct.desc.replace(/^Cocok untuk:\s*/i, '')}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#131922] border border-white/10">
                <span className="font-headline text-xs font-bold uppercase tracking-wider text-slate-300">
                  Jumlah Beli
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setOrderQty((q) => Math.max(1, q - 1))}
                    disabled={orderQty <= 1}
                    className="w-8 h-8 rounded-lg bg-[#1c2432] border border-white/15 text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer flex items-center justify-center font-bold"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-headline font-black text-sm text-white tabular-nums">
                    {orderQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOrderQty((q) => Math.min(confirmProduct.stock, q + 1))}
                    disabled={orderQty >= confirmProduct.stock}
                    className="w-8 h-8 rounded-lg bg-[#1c2432] border border-white/15 text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer flex items-center justify-center font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between px-1">
                <span className="font-headline text-xs uppercase tracking-wider text-slate-400 font-bold">
                  Total Pembayaran
                </span>
                <span className="font-headline font-black text-lg text-[#9cb4cc] tabular-nums">
                  Rp {(confirmProduct.price * orderQty).toLocaleString('id-ID')}
                </span>
              </div>

              <p className="text-[11px] font-body text-slate-400 bg-[#131922]/70 border border-white/10 rounded-xl px-3.5 py-2.5 leading-relaxed">
                Pembayaran dilakukan cash atau QRIS langsung saat Anda tiba di Studio Cukur.
              </p>

              {orderError && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] shrink-0">
                    !
                  </span>
                  <span>{orderError}</span>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmProduct(null)}
                className="px-4 py-2.5 rounded-xl bg-[#131922] border border-white/15 text-slate-300 hover:text-white text-xs font-headline font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmOrder}
                disabled={submittingOrder}
                className="px-5 py-2.5 rounded-xl bg-white text-neutral-900 hover:bg-slate-200 text-xs font-headline font-black uppercase tracking-wider cursor-pointer transition-all shadow-md flex items-center gap-1.5 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>{submittingOrder ? 'Memproses...' : 'Konfirmasi Pesan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
