import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadCsv } from '../../lib/csv';
import { tanggalHariIni } from '../../lib/jam';

type KondisiBarang = 'Baik' | 'Rusak' | 'Perlu Ganti';

interface InventarisItem {
  id: string;
  nama_barang: string;
  kategori: string;
  kondisi: KondisiBarang;
  satuan: string;
  jumlah: number;
}

const DEFAULT_KATEGORI_SUGGESTIONS = [
  'Alat Cukur',
  'Peralatan Salon',
  'Furnitur',
  'Perlengkapan',
  'Bahan Perm dan Keratin',
];

const KONDISI_OPTIONS: KondisiBarang[] = ['Baik', 'Perlu Ganti', 'Rusak'];
const DEFAULT_SATUAN_OPTIONS = ['pcs', 'unit', 'set', 'botol', 'pack', 'box', 'buah'];

export default function AdminInventarisView() {
  const { user } = useAuth();
  const canManage = String(user?.role || '').toLowerCase() === 'admin';

  const [items, setItems] = useState<InventarisItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ message: string; variant: 'success' | 'danger' } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [kondisiFilter, setKondisiFilter] = useState<'SEMUA' | KondisiBarang>('SEMUA');
  const [kategoriFilter, setKategoriFilter] = useState<string>('SEMUA');
  const [busyQtyId, setBusyQtyId] = useState<string | null>(null);

  // Modal Tambah / Edit
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventarisItem | null>(null);
  const [form, setForm] = useState<{
    nama_barang: string;
    kategori: string;
    kondisi: KondisiBarang;
    satuan: string;
    jumlah: string;
  }>({
    nama_barang: '',
    kategori: 'Alat Cukur',
    kondisi: 'Baik',
    satuan: 'pcs',
    jumlah: '1',
  });
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modal Konfirmasi Hapus
  const [deletingItem, setDeletingItem] = useState<InventarisItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchInventaris = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/inventaris');
      setItems(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: any) {
      setItems([]);
      setError(err.response?.data?.message || 'Gagal memuat data inventaris.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInventaris();
  }, [fetchInventaris]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((it) => {
      if (it.kategori?.trim()) set.add(it.kategori.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [items]);

  const categorySuggestions = useMemo(() => {
    const set = new Set<string>(DEFAULT_KATEGORI_SUGGESTIONS);
    categories.forEach((c) => set.add(c));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [categories]);

  const satuanOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_SATUAN_OPTIONS);
    items.forEach((it) => {
      if (it.satuan?.trim()) set.add(it.satuan.trim());
    });
    if (form.satuan?.trim()) set.add(form.satuan.trim());
    return Array.from(set);
  }, [items, form.satuan]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (kondisiFilter !== 'SEMUA' && item.kondisi !== kondisiFilter) {
        return false;
      }
      if (kategoriFilter !== 'SEMUA' && item.kategori !== kategoriFilter) {
        return false;
      }
      if (!q) return true;
      return [item.nama_barang, item.kategori, item.kondisi, item.satuan]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, searchQuery, kondisiFilter, kategoriFilter]);

  const baikCount = useMemo(() => items.filter((i) => i.kondisi === 'Baik').length, [items]);
  const rusakPerluGantiCount = useMemo(
    () => items.filter((i) => i.kondisi === 'Rusak' || i.kondisi === 'Perlu Ganti').length,
    [items]
  );

  const openAdd = () => {
    if (!canManage) return;
    setEditingItem(null);
    setModalError('');
    setForm({
      nama_barang: '',
      kategori: 'Alat Cukur',
      kondisi: 'Baik',
      satuan: 'pcs',
      jumlah: '1',
    });
    setShowModal(true);
  };

  const openEdit = (item: InventarisItem) => {
    if (!canManage) return;
    setEditingItem(item);
    setModalError('');
    setForm({
      nama_barang: item.nama_barang,
      kategori: item.kategori,
      kondisi: item.kondisi,
      satuan: item.satuan,
      jumlah: String(item.jumlah),
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setModalError('');

    const cleanNama = form.nama_barang.trim();
    const cleanKategori = form.kategori.trim();
    const cleanSatuan = form.satuan.trim();
    const jumlahStr = form.jumlah.trim();
    const jumlahNum = Number(jumlahStr);

    if (cleanNama.length < 2) {
      setModalError('Nama barang minimal 2 karakter.');
      return;
    }
    if (cleanKategori.length < 2) {
      setModalError('Kategori barang minimal 2 karakter.');
      return;
    }
    if (!cleanSatuan) {
      setModalError('Satuan barang wajib diisi.');
      return;
    }
    if (!jumlahStr || !/^\d+$/.test(jumlahStr) || !Number.isFinite(jumlahNum) || jumlahNum < 0 || jumlahNum > 100000) {
      setModalError('Jumlah harus berupa angka bulat valid antara 0 sampai 100.000.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        nama_barang: cleanNama,
        kategori: cleanKategori,
        kondisi: form.kondisi,
        satuan: form.satuan.trim(),
        jumlah: Math.floor(jumlahNum),
      };
      if (editingItem) {
        const res = await api.patch(`/inventaris/${editingItem.id}`, payload);
        setNotice({
          message: res.data?.message || `Barang "${payload.nama_barang}" berhasil diperbarui.`,
          variant: 'success',
        });
      } else {
        const res = await api.post('/inventaris', payload);
        setNotice({
          message: res.data?.message || `Barang "${payload.nama_barang}" berhasil ditambahkan.`,
          variant: 'success',
        });
      }
      setShowModal(false);
      await fetchInventaris();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Gagal menyimpan data barang.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjustQuantity = async (item: InventarisItem, delta: number) => {
    if (!canManage || busyQtyId === item.id) return;
    const nextQty = item.jumlah + delta;
    if (nextQty < 0) return;

    setBusyQtyId(item.id);
    setError('');
    try {
      await api.patch(`/inventaris/${item.id}`, { jumlah: nextQty });
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, jumlah: nextQty } : row))
      );
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memperbarui jumlah stok.');
    } finally {
      setBusyQtyId(null);
    }
  };

  const handleDelete = async () => {
    if (!canManage || !deletingItem) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await api.delete(`/inventaris/${deletingItem.id}`);
      setNotice({
        message: res.data?.message || `Barang "${deletingItem.nama_barang}" berhasil dihapus.`,
        variant: 'danger',
      });
      setDeletingItem(null);
      await fetchInventaris();
    } catch (err: any) {
      setDeleteError(err.response?.data?.message || 'Gagal menghapus barang.');
    } finally {
      setDeleting(false);
    }
  };

  const getKondisiBadge = (kondisi: KondisiBarang) => {
    if (kondisi === 'Baik') {
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    }
    if (kondisi === 'Perlu Ganti') {
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    }
    return 'bg-[#9e3546]/20 text-[#f0c4cb] border-[#c97885]/40';
  };

  const handleDownloadCsv = () => {
    const rows = filteredItems.map((item, idx) => [
      idx + 1,
      item.nama_barang,
      item.kategori,
      item.kondisi,
      item.jumlah,
      item.satuan,
    ]);
    downloadCsv(
      `inventaris-stok-${tanggalHariIni()}.csv`,
      ['No', 'Nama Barang', 'Kategori', 'Kondisi', 'Jumlah', 'Satuan'],
      rows
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            STOK &amp; PERLENGKAPAN
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            INVENTARIS &amp; STOK
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={loading || filteredItems.length === 0}
            className="px-4 py-2.5 rounded-xl bg-[#1c2432] text-white border border-white/15 text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-[#253144] flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Download CSV</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 flex items-center gap-1.5 transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Tambah Barang</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            notice.variant === 'danger'
              ? 'bg-[#28151a]/95 border-[#c97885]/40 text-[#f0c4cb]'
              : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className={`cursor-pointer ${
              notice.variant === 'danger' ? 'text-[#e08a98] hover:text-white' : 'text-emerald-400 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
          {error}
        </div>
      )}

      {/* 3 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 shadow-xl text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <span className="block text-[10px] font-headline font-bold uppercase tracking-wider text-slate-400">
            TOTAL ITEM
          </span>
          <div className="font-headline font-black text-3xl mt-1.5 text-white tabular-nums">
            {items.length}
          </div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 shadow-xl text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <span className="block text-[10px] font-headline font-bold uppercase tracking-wider text-slate-400">
            KONDISI BAIK
          </span>
          <div className="font-headline font-black text-3xl mt-1.5 text-emerald-400 tabular-nums">
            {baikCount}
          </div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 shadow-xl text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <span className="block text-[10px] font-headline font-bold uppercase tracking-wider text-slate-400">
            RUSAK / PERLU GANTI
          </span>
          <div className="font-headline font-black text-3xl mt-1.5 text-amber-400 tabular-nums">
            {rusakPerluGantiCount}
          </div>
        </div>
      </div>

      {/* Search Bar & Filter Kondisi + Filter Kategori */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <span className="material-symbols-outlined text-[18px] text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama barang atau kategori..."
            className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#1c2432]/95 border border-white/15 hover:border-slate-300/35 text-xs sm:text-sm text-white placeholder:text-slate-400 shadow-md transition-all focus:outline-none focus:border-[#9cb4cc]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <select
            aria-label="Filter berdasarkan kategori"
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            className="h-11 px-3.5 rounded-xl bg-[#1c2432]/95 border border-white/15 hover:border-slate-300/35 text-xs font-bold text-white shadow-md cursor-pointer transition-all focus:outline-none focus:border-[#9cb4cc]"
          >
            <option value="SEMUA">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter berdasarkan kondisi"
            value={kondisiFilter}
            onChange={(e) => setKondisiFilter(e.target.value as 'SEMUA' | KondisiBarang)}
            className="h-11 px-3.5 rounded-xl bg-[#1c2432]/95 border border-white/15 hover:border-slate-300/35 text-xs font-bold text-white shadow-md cursor-pointer transition-all focus:outline-none focus:border-[#9cb4cc]"
          >
            <option value="SEMUA">Semua Kondisi</option>
            <option value="Baik">Baik</option>
            <option value="Perlu Ganti">Perlu Ganti</option>
            <option value="Rusak">Rusak</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl transition-all duration-300 ease-out hover:border-slate-300/35 hover:shadow-[0_24px_50px_rgba(0,0,0,0.42),0_0_24px_rgba(155,183,212,0.16)]">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat data inventaris dari database...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-500">inventory_2</span>
            <p className="text-sm font-bold text-white uppercase">Belum Ada Barang Inventaris</p>
            <p className="text-xs">Klik &quot;Tambah Barang&quot; untuk menambahkan perlengkapan studio.</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-3">
            <p className="text-sm font-bold text-white uppercase">Tidak Ada Barang yang Cocok</p>
            <p className="text-xs">Coba ubah kata kunci pencarian, kategori, atau filter kondisi.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setKategoriFilter('SEMUA');
                setKondisiFilter('SEMUA');
              }}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-headline font-bold uppercase tracking-wider cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3.5">Nama Barang</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Kondisi</th>
                  <th className="px-4 py-3.5">Jumlah</th>
                  {canManage && <th className="px-5 py-3.5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredItems.map((item) => {
                  const isQtyBusy = busyQtyId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-5 py-4 font-bold text-white">{item.nama_barang}</td>
                      <td className="px-4 py-4 text-slate-300">{item.kategori}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-headline font-black uppercase tracking-wider border ${getKondisiBadge(
                            item.kondisi
                          )}`}
                        >
                          {item.kondisi}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2.5">
                          {canManage && (
                            <button
                              type="button"
                              disabled={isQtyBusy || item.jumlah <= 0}
                              onClick={() => handleAdjustQuantity(item, -1)}
                              aria-label={`Kurangi jumlah ${item.nama_barang}`}
                              className="w-7 h-7 rounded-lg bg-[#101620] hover:bg-white/15 border border-white/15 text-white font-bold flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                            >
                              -
                            </button>
                          )}
                          <span className="font-headline font-bold text-white tabular-nums min-w-[54px] text-center">
                            {item.jumlah} {item.satuan}
                          </span>
                          {canManage && (
                            <button
                              type="button"
                              disabled={isQtyBusy}
                              onClick={() => handleAdjustQuantity(item, 1)}
                              aria-label={`Tambah jumlah ${item.nama_barang}`}
                              className="w-7 h-7 rounded-lg bg-[#101620] hover:bg-white/15 border border-white/15 text-white font-bold flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                            >
                              +
                            </button>
                          )}
                        </div>
                      </td>
                      {canManage && (
                        <td className="px-5 py-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-bold cursor-pointer transition-all active:scale-95"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('');
                              setDeletingItem(item);
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[#9e3546]/20 hover:bg-[#9e3546]/35 border border-[#c97885]/40 text-[#f0c4cb] text-xs font-bold cursor-pointer transition-all active:scale-95"
                          >
                            Hapus
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Barang */}
      {showModal && canManage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => !submitting && setShowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-black text-base uppercase">
                {editingItem ? 'Edit Barang Inventaris' : 'Tambah Barang Baru'}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                {modalError}
              </div>
            )}

            <form noValidate onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Nama Barang</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.nama_barang}
                  onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
                  placeholder="Contoh: Gunting Potong 6 inci"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Kategori</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={255}
                  list="inventaris-kategori-list"
                  value={form.kategori}
                  onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                  placeholder="Contoh: Alat Cukur"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
                <datalist id="inventaris-kategori-list">
                  {categorySuggestions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Kondisi</label>
                  <select
                    value={form.kondisi}
                    onChange={(e) => setForm({ ...form, kondisi: e.target.value as KondisiBarang })}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  >
                    {KONDISI_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Jumlah</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.jumlah}
                    onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Satuan</label>
                  <select
                    value={form.satuan}
                    onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0f141c] border border-white/15 text-white cursor-pointer"
                  >
                    {satuanOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 font-headline font-black uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
              >
                {submitting ? 'MENYIMPAN...' : editingItem ? 'SIMPAN PERUBAHAN' : 'TAMBAH BARANG'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deletingItem && canManage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => !deleting && setDeletingItem(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4 shadow-2xl text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[#28151a] text-[#e08a98] border border-[#c97885]/40 shadow-lg">
              <span className="material-symbols-outlined text-[26px]">delete_forever</span>
            </div>

            <div>
              <h3 className="font-headline font-black text-base uppercase text-white">Hapus Barang?</h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Apakah Anda yakin ingin menghapus{' '}
                <strong className="text-white">{deletingItem.nama_barang}</strong> dari inventaris?
              </p>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs text-left">
                {deleteError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                disabled={deleting}
                className="h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="h-10 rounded-xl bg-[#9e3546] hover:bg-[#b03f52] border border-[#c97885]/40 text-white font-headline font-black text-xs uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
