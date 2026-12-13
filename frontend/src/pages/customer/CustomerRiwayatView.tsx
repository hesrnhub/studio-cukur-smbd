import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface TransactionItem {
  jenis: 'layanan' | 'produk' | string;
  id: string;
  waktu: string;
  status: string;
  nominal: number;
  nomor: string;
  treatment: string;
  branch_id?: string | null;
  nama_cabang?: string | null;
  barber_id?: string | null;
  nama_kapster?: string | null;
  review_id?: string | null;
  review_rating?: number | null;
  durasi?: number | null;
  jam_mulai: string;
  jam_selesai: string;
  kategori?: string | null;
  qty?: number | null;
  harga_satuan?: number | null;
  satuan?: string | null;
  deskripsi_barang?: string | null;
  confirmed_by_name?: string | null;
  confirmed_by_role?: string | null;
  confirmed_at?: string | null;
}

interface TransactionSummary {
  total_kunjungan: number;
  total_layanan: number;
  total_produk: number;
  total_pembayaran: number;
  kunjungan_terakhir: string | null;
}

type JenisFilter = 'semua' | 'layanan' | 'produk';

const PRODUCT_CATEGORY_LABELS: Record<string, string> = {
  styling: 'Styling & Pomade',
  care: 'Hair Care',
  tools: 'Tools & Peralatan',
};

const ITEMS_PER_PAGE = 5;

function formatTanggalPanjang(waktuStr?: string | null): string {
  if (!waktuStr) return '-';
  const datePart = String(waktuStr).slice(0, 10);
  const dt = new Date(`${datePart}T00:00:00+07:00`);
  if (Number.isNaN(dt.getTime())) return datePart;
  return dt.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

function formatTanggalSingkat(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const datePart = String(dateStr).slice(0, 10);
  const dt = new Date(`${datePart}T00:00:00+07:00`);
  if (Number.isNaN(dt.getTime())) return datePart;
  return dt.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

export default function CustomerRiwayatView({
  onOpenTicket,
  onReviewTicket,
  refreshKey = 0,
}: {
  onOpenTicket?: (ticket: any) => void;
  onReviewTicket?: (ticket: any) => void;
  refreshKey?: number;
}) {
  const { user } = useAuth();
  const [items, setItems] = useState<TransactionItem[]>([]);
  const [summary, setSummary] = useState<TransactionSummary>({
    total_kunjungan: 0,
    total_layanan: 0,
    total_produk: 0,
    total_pembayaran: 0,
    kunjungan_terakhir: null,
  });
  const [jenisFilter, setJenisFilter] = useState<JenisFilter>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<TransactionItem | null>(null);

  useEffect(() => {
    if (!selectedOrderDetail) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedOrderDetail(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedOrderDetail]);

  const fetchTransactions = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/users/${user.id}/transactions`, {
        params: { jenis: jenisFilter, page: currentPage, limit: ITEMS_PER_PAGE },
      });
      const rows = Array.isArray(res.data?.data) ? res.data.data : [];
      const pag = res.data?.pagination;
      const sum = res.data?.summary;
      setItems(rows);
      setTotalPages(Math.max(1, pag?.total_pages || 1));
      if (sum) {
        setSummary({
          total_kunjungan: Number(sum.total_kunjungan || 0),
          total_layanan: Number(sum.total_layanan || 0),
          total_produk: Number(sum.total_produk || 0),
          total_pembayaran: Number(sum.total_pembayaran || 0),
          kunjungan_terakhir: sum.kunjungan_terakhir || null,
        });
      }
    } catch (err: any) {
      setItems([]);
      setError(err.response?.data?.message || 'Gagal memuat riwayat transaksi.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, jenisFilter, currentPage]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions, refreshKey]);

  const handleJenisChange = (next: JenisFilter) => {
    setJenisFilter(next);
    setCurrentPage(1);
  };

  const formatRupiah = (amount: number) => `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;

  const getStatusStyle = (status: string) => {
    const s = String(status || '').toLowerCase();
    if (s === 'selesai') {
      return {
        label: 'Selesai',
        pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
        dot: 'bg-emerald-400',
      };
    }
    if (s === 'batal' || s === 'dibatalkan') {
      return {
        label: s === 'dibatalkan' ? 'Dibatalkan' : 'Batal',
        pill: 'bg-[#9e3546]/20 text-[#f0c4cb] border-[#c97885]/40',
        dot: 'bg-[#e08a98]',
      };
    }
    if (s === 'dilayani') {
      return {
        label: 'Dilayani',
        pill: 'bg-[#a7c9f8]/20 text-[#dbeafe] border-[#a7c9f8]/45',
        dot: 'bg-[#a7c9f8]',
      };
    }
    if (s === 'pending') {
      return {
        label: 'Menunggu Studio',
        pill: 'bg-[#2a3647] text-[#cbd9e6] border-[#9cb4cc]/35',
        dot: 'bg-[#9cb4cc]',
      };
    }
    return {
      label: status,
      pill: 'bg-[#2a3647] text-slate-200 border-white/15',
      dot: 'bg-slate-400',
    };
  };

  const summaryCount = jenisFilter === 'produk' ? summary.total_produk : summary.total_kunjungan;
  const summaryTitle =
    jenisFilter === 'produk'
      ? 'TOTAL PEMBELIAN PRODUK'
      : jenisFilter === 'layanan'
        ? 'TOTAL KUNJUNGAN TREATMENT'
        : 'TOTAL TRANSAKSI SELESAI';
  const summaryUnit =
    jenisFilter === 'produk'
      ? 'PESANAN PRODUK'
      : jenisFilter === 'layanan'
        ? 'KALI LAYANAN'
        : 'TRANSAKSI';

  return (
    <div className="w-full max-w-full min-w-0 bg-transparent flex-grow overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-5 sm:space-y-7 pb-28 sm:pb-16 min-w-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-5 pb-3 sm:pb-4 border-b border-black/10">
          <div className="space-y-1 sm:space-y-1.5">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-700 font-headline">
              BOOKING &amp; PEMBELIAN
            </span>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              MY HISTORY
            </h1>
            <p className="font-body text-xs sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Catatan riwayat kunjungan layanan dan pembelian produk Anda di Studio Cukur.
            </p>
          </div>

          {/* Filter Tabs: Semua / Layanan / Produk */}
          <div className="flex items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-xl bg-[#18212c]/90 border border-white/15 self-start sm:self-auto shrink-0 shadow-md backdrop-blur-sm">
            {[
              { id: 'semua', label: 'Semua' },
              { id: 'layanan', label: 'Layanan' },
              { id: 'produk', label: 'Produk' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleJenisChange(tab.id as JenisFilter)}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-[11px] sm:text-xs font-headline font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  jenisFilter === tab.id
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2 Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          <div className="animate-cardFadeIn metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 shadow-xl flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="block text-[10px] sm:text-[11px] font-headline font-bold uppercase tracking-wider text-slate-400">
                {summaryTitle}
              </span>
              <div className="flex items-baseline gap-2.5">
                <span className="font-headline font-black text-3xl sm:text-4xl text-white tabular-nums">
                  {summaryCount}
                </span>
                <span className="text-[11px] sm:text-xs font-headline font-bold uppercase tracking-wider text-slate-400">
                  {summaryUnit}
                </span>
              </div>
            </div>
            <div className="pt-3 border-t border-white/10 text-xs text-slate-400">
              Transaksi Terakhir:{' '}
              <strong className="text-white">
                {formatTanggalSingkat(summary.kunjungan_terakhir)}
              </strong>
            </div>
          </div>

          <div className="animate-cardFadeIn metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 shadow-xl flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="block text-[10px] sm:text-[11px] font-headline font-bold uppercase tracking-wider text-slate-400">
                TOTAL PEMBAYARAN
              </span>
              <div className="font-headline font-black text-3xl sm:text-4xl text-white tabular-nums">
                {formatRupiah(summary.total_pembayaran)}
              </div>
            </div>
            <div className="pt-3 border-t border-white/10 text-xs text-slate-400">
              *Pembayaran dilakukan langsung di studio
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
            {error}
          </div>
        )}

        {loading ? (
          <div className="metallic-glass rounded-2xl p-8 text-center text-slate-300 text-sm bg-[#1c2432]/95 border border-white/20">
            Memuat riwayat transaksi dari database...
          </div>
        ) : items.length === 0 ? (
          <div className="animate-cardFadeIn metallic-glass rounded-2xl p-10 text-center bg-[#1c2432]/95 border border-white/20 space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-400">receipt_long</span>
            <h3 className="font-headline font-bold text-base text-white uppercase">
              {jenisFilter === 'produk'
                ? 'Belum Ada Riwayat Pembelian Produk'
                : jenisFilter === 'layanan'
                  ? 'Belum Ada Riwayat Layanan'
                  : 'Belum Ada Riwayat Transaksi'}
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {jenisFilter === 'produk'
                ? 'Belum ada pesanan pembelian produk yang tercatat untuk akun Anda.'
                : jenisFilter === 'layanan'
                  ? 'Belum ada transaksi layanan yang tercatat di database untuk akun Anda.'
                  : 'Belum ada transaksi layanan maupun pembelian produk yang tercatat untuk akun Anda.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const badge = getStatusStyle(item.status);
              const isProduk = item.jenis === 'produk';
              const jamMulaiTitik = item.jam_mulai ? item.jam_mulai.replace(':', '.') : '-';
              const jamSelesaiTitik = item.jam_selesai ? item.jam_selesai.replace(':', '.') : '';
              return (
                <div
                  key={`${item.jenis}-${item.id}`}
                  className="animate-cardFadeIn metallic-glass rounded-2xl p-4 sm:p-6 bg-[#1c2432]/95 border border-white/15 shadow-xl space-y-4 hover:border-white/30 transition-all"
                >
                  {/* Top Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-[#101620] border border-white/15 font-headline font-black text-[11px] text-white tracking-wider">
                        {isProduk ? `ORDER #${item.nomor}` : `TIKET #${item.nomor}`}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/10 text-[10px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
                        {isProduk ? 'Produk' : 'Layanan'}
                      </span>
                      <span className="text-slate-500">•</span>
                      <span className="text-slate-300 font-medium">
                        {formatTanggalPanjang(item.waktu)}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-headline font-black uppercase tracking-wider border ${badge.pill}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                      <span>{badge.label}</span>
                    </span>
                  </div>

                  {/* Bottom Details & Action Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="font-headline font-black text-base sm:text-lg text-white leading-snug">
                        {item.treatment}
                      </h3>
                      {isProduk ? (
                        <div className="space-y-1 text-xs text-slate-300">
                          {item.kategori && (
                            <div>
                              Kategori:{' '}
                              <strong className="text-white">
                                {PRODUCT_CATEGORY_LABELS[item.kategori] || item.kategori}
                              </strong>
                            </div>
                          )}
                          <div>
                            Jumlah Pembelian:{' '}
                            <strong className="text-[#9cb4cc]">
                              {item.qty || 1} {item.satuan || 'pcs'}
                            </strong>
                          </div>
                          {item.harga_satuan !== null && item.harga_satuan !== undefined && (
                            <div>
                              Harga Satuan:{' '}
                              <strong className="text-slate-200">{formatRupiah(item.harga_satuan)}</strong>
                            </div>
                          )}
                          {item.confirmed_by_name && (
                            <div>
                              Dikonfirmasi oleh:{' '}
                              <strong className="text-emerald-300">
                                {item.confirmed_by_name}
                                {item.confirmed_by_role ? ` (${item.confirmed_by_role})` : ''}
                              </strong>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1 text-xs text-slate-300">
                          {item.nama_cabang && (
                            <div>
                              Cabang: <strong className="text-white">{item.nama_cabang}</strong>
                            </div>
                          )}
                          {item.nama_kapster && (
                            <div>
                              Kapster: <strong className="text-[#9cb4cc]">{item.nama_kapster}</strong>
                            </div>
                          )}
                          <div>
                            Durasi:{' '}
                            <strong className="space-y-1 text-xs text-slate-300">
                              {item.durasi ? `${item.durasi} Menit` : '-'}
                            </strong>
                          </div>
                          {item.jam_mulai && (
                            <div>
                              Slot Waktu:{' '}
                              <strong className="space-y-1 text-xs text-slate-300">
                                {jamMulaiTitik}
                                {jamSelesaiTitik ? ` - ${jamSelesaiTitik}` : ''} WIB
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-5 pt-3 sm:pt-0 border-t sm:border-t-0 border-white/10">
                      <div className="text-left sm:text-right">
                        <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                          TOTAL PEMBAYARAN
                        </span>
                        <span className="font-headline font-black text-lg sm:text-xl text-white tabular-nums">
                          {formatRupiah(item.nominal)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {String(item.status).toLowerCase() === 'selesai' && (
                          item.review_id ? (
                            <span className="inline-flex items-center justify-center gap-1 sm:w-[130px] px-3 py-2.5 rounded-xl bg-[#9cb4cc]/15 border border-[#9cb4cc]/35 text-[#cbd9e6] text-[11px] font-headline font-bold uppercase tracking-wider shrink-0">
                              <span className="text-amber-300">★</span>
                              <span>{item.review_rating || 5}/5 Diulas</span>
                            </span>
                          ) : onReviewTicket ? (
                            <button
                              type="button"
                              onClick={() => onReviewTicket(item)}
                              className="sm:w-[130px] px-3.5 py-2.5 rounded-xl bg-[#9cb4cc] hover:bg-[#b0c6dc] text-[#111822] text-[11px] font-headline font-black uppercase tracking-wider shadow-[0_6px_16px_rgba(155,183,212,0.28)] transition-all cursor-pointer active:scale-95 shrink-0 inline-flex items-center justify-center gap-1 whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[15px]">star</span>
                              <span>Beri Ulasan</span>
                            </button>
                          ) : null
                        )}
                        {isProduk ? (
                          <button
                            type="button"
                            onClick={() => setSelectedOrderDetail(item)}
                            className="sm:w-[140px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 text-[11px] font-headline font-black uppercase tracking-wider shadow-md transition-all cursor-pointer active:scale-95 shrink-0 text-center whitespace-nowrap"
                          >
                            DETAIL PESANAN
                          </button>
                        ) : onOpenTicket ? (
                          <button
                            type="button"
                            onClick={() => onOpenTicket(item)}
                            className="sm:w-[140px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 text-[11px] font-headline font-black uppercase tracking-wider shadow-md transition-all cursor-pointer active:scale-95 shrink-0 text-center whitespace-nowrap"
                          >
                            DETAIL TIKET
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-3">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-2 rounded-xl bg-[#1c2432] border border-white/15 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <span className="text-xs font-bold text-neutral-800 px-3">
                  Halaman {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3.5 py-2 rounded-xl bg-[#1c2432] border border-white/15 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Detail Pesanan Produk */}
      {selectedOrderDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
          onClick={() => setSelectedOrderDetail(null)}
        >
          <div
            className="relative w-full max-w-[440px] max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/20 text-white shadow-2xl bg-[#1c2432]/98"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#9bb7d4]/70 to-transparent" />

            <header className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-white/10 bg-[#141b25]">
              <div>
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wide text-white font-display">
                  Detail Pesanan Produk
                </h2>
                <p className="text-[11px] text-[#9cb4cc] font-semibold mt-0.5">
                  ORDER #{selectedOrderDetail.nomor}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail pesanan"
                onClick={() => setSelectedOrderDetail(null)}
                className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#232d3b] hover:bg-[#2f3d50] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </header>

            <div className="p-5 space-y-4 text-xs">
              {/* Info Produk */}
              <div className="rounded-xl p-4 bg-[#141b25] border border-white/10 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Detail Produk
                    </span>
                    <h3 className="font-headline font-black text-base text-white mt-0.5">
                      {selectedOrderDetail.treatment}
                    </h3>
                    {selectedOrderDetail.kategori && (
                      <span className="text-[11px] text-[#9cb4cc] font-semibold">
                        {PRODUCT_CATEGORY_LABELS[selectedOrderDetail.kategori] || selectedOrderDetail.kategori}
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-headline font-black uppercase border shrink-0 ${
                      getStatusStyle(selectedOrderDetail.status).pill
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${getStatusStyle(selectedOrderDetail.status).dot}`} />
                    <span>{getStatusStyle(selectedOrderDetail.status).label}</span>
                  </span>
                </div>
                {selectedOrderDetail.deskripsi_barang && (
                  <p className="text-[11px] text-slate-300 leading-relaxed pt-1 border-t border-white/10">
                    {selectedOrderDetail.deskripsi_barang}
                  </p>
                )}
              </div>

              {/* Rincian Harga */}
              <div className="rounded-xl p-4 bg-[#141b25] border border-white/10 space-y-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Rincian Pembayaran
                </span>
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-slate-400">Harga Satuan</span>
                  <span className="font-semibold text-white tabular-nums">
                    {formatRupiah(selectedOrderDetail.harga_satuan || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-slate-400">Jumlah Pembelian</span>
                  <span className="font-semibold text-[#9cb4cc] tabular-nums">
                    {selectedOrderDetail.qty || 1} {selectedOrderDetail.satuan || 'pcs'}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-slate-300 font-bold uppercase text-[11px]">Total Harga</span>
                  <span className="font-headline font-black text-base text-[#cbd9e6] tabular-nums">
                    {formatRupiah(selectedOrderDetail.nominal)}
                  </span>
                </div>
              </div>

              {/* Timestamp & Pengkonfirmasi */}
              <div className="rounded-xl p-4 bg-[#141b25] border border-white/10 space-y-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Waktu &amp; Konfirmasi Studio
                </span>
                <div className="flex justify-between items-start gap-3 py-1 border-b border-white/5">
                  <span className="text-slate-400 shrink-0">Waktu Pemesanan</span>
                  <span className="text-right font-semibold text-white tabular-nums">
                    {formatTanggalPanjang(selectedOrderDetail.waktu)} •{' '}
                    {(selectedOrderDetail.waktu?.slice(11, 16) || '-').replace(':', '.')} WIB
                  </span>
                </div>
                <div className="flex justify-between items-start gap-3 py-1 border-b border-white/5">
                  <span className="text-slate-400 shrink-0">Dikonfirmasi Oleh</span>
                  <span className="text-right font-bold text-[#9cb4cc]">
                    {selectedOrderDetail.confirmed_by_name
                      ? `${selectedOrderDetail.confirmed_by_name}${
                          selectedOrderDetail.confirmed_by_role ? ` (${selectedOrderDetail.confirmed_by_role})` : ''
                        }`
                      : String(selectedOrderDetail.status).toLowerCase() === 'pending'
                        ? 'Menunggu konfirmasi studio'
                        : 'Admin Studio'}
                  </span>
                </div>
                <div className="flex justify-between items-start gap-3 pt-1">
                  <span className="text-slate-400 shrink-0">Waktu Konfirmasi</span>
                  <span className="text-right font-semibold text-white tabular-nums">
                    {selectedOrderDetail.confirmed_at
                      ? `${formatTanggalPanjang(selectedOrderDetail.confirmed_at)} • ${(selectedOrderDetail.confirmed_at.slice(11, 16) || '-').replace(':', '.')} WIB`
                      : '-'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                className="w-full py-2.5 px-4 rounded-xl font-headline font-bold text-xs uppercase tracking-wider text-neutral-900 bg-white hover:bg-slate-100 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
