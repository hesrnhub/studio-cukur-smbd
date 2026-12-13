import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface BranchItem {
  id: string;
  kode_cabang: string;
  nama_cabang: string;
  tipe: 'Pusat' | 'Cabang' | 'Franchise';
  alamat: string;
  kota: string;
  no_whatsapp: string;
  foto_url?: string;
  maps_url?: string;
  jam_buka: string;
  jam_tutup: string;
  jumlah_blok_waktu: number;
  hari_operasional: string;
  is_active: boolean;
  jumlah_kapster?: number;
  avg_rating?: number | null;
  review_count?: number;
}

const HARI_MAP: Record<string, string> = {
  '1': 'Sen',
  '2': 'Sel',
  '3': 'Rab',
  '4': 'Kam',
  '5': 'Jum',
  '6': 'Sab',
  '7': 'Min',
};

function formatHari(csv: string): string {
  return csv
    .split(',')
    .map((x) => HARI_MAP[x.trim()] || x.trim())
    .filter(Boolean)
    .join(', ');
}

const EMPTY_FORM = {
  kode_cabang: '',
  nama_cabang: '',
  tipe: 'Cabang' as 'Pusat' | 'Cabang' | 'Franchise',
  kota: '',
  alamat: '',
  no_whatsapp: '',
  foto_url: '',
  maps_url: '',
  jam_buka: '08:00',
  jam_tutup: '12:30',
  jumlah_blok_waktu: '6',
  hari_operasional: '3,4,5,6',
};

function isValidWaOptional(raw: string): boolean {
  const digits = raw.replace(/[\s\-()+]/g, '');
  if (!/^\d+$/.test(digits)) return false;
  const normalized = digits.startsWith('62')
    ? digits
    : digits.startsWith('0')
      ? `62${digits.slice(1)}`
      : digits.startsWith('8')
        ? `62${digits}`
        : digits;
  return /^628\d{8,12}$/.test(normalized);
}

export default function AdminCabangView() {
  const { user } = useAuth();
  const canManage = String(user?.role || '').toLowerCase() === 'admin' && Boolean(user?.isOwner);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<BranchItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchBranches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/branches', { params: { all: 'true' } });
      setBranches(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat daftar cabang.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (b: BranchItem) => {
    setEditing(b);
    setForm({
      kode_cabang: b.kode_cabang,
      nama_cabang: b.nama_cabang,
      tipe: (b.tipe === 'Pusat' ? 'Pusat' : 'Cabang') as 'Pusat' | 'Cabang' | 'Franchise',
      kota: b.kota,
      alamat: b.alamat,
      no_whatsapp: b.no_whatsapp || '',
      foto_url: b.foto_url || '',
      maps_url: b.maps_url || '',
      jam_buka: b.jam_buka || '08:00',
      jam_tutup: b.jam_tutup || '12:30',
      jumlah_blok_waktu: String(b.jumlah_blok_waktu ?? 6),
      hari_operasional: b.hari_operasional || '3,4,5,6',
    });
    setFormError('');
    setShowModal(true);
  };

  const toggleDay = (dayNum: string) => {
    const current = form.hari_operasional
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const next = current.includes(dayNum)
      ? current.filter((d) => d !== dayNum)
      : [...current, dayNum].sort((a, b) => Number(a) - Number(b));
    setForm({ ...form, hari_operasional: next.join(',') });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanCode = form.kode_cabang.trim().toUpperCase();
    const cleanName = form.nama_cabang.trim();
    const cleanKota = form.kota.trim();
    const cleanAlamat = form.alamat.trim();
    const cleanWa = form.no_whatsapp.trim();
    const cleanMaps = form.maps_url.trim();
    const blokStr = String(form.jumlah_blok_waktu ?? '').trim();

    if (!editing) {
      if (!cleanCode) {
        setFormError('Kode cabang wajib diisi.');
        return;
      }
      if (!/^[A-Z0-9-]{2,20}$/.test(cleanCode)) {
        setFormError('Kode cabang harus 2-20 karakter (huruf, angka, atau tanda hubung "-").');
        return;
      }
    }
    if (!cleanName || !cleanKota || !cleanAlamat) {
      setFormError('Nama cabang, kota, dan alamat wajib diisi.');
      return;
    }
    if (cleanName.length < 3 || cleanName.length > 100) {
      setFormError('Nama cabang harus 3 sampai 100 karakter.');
      return;
    }
    if (cleanKota.length < 2 || cleanKota.length > 60) {
      setFormError('Nama kota harus 2 sampai 60 karakter.');
      return;
    }
    if (cleanAlamat.length < 5) {
      setFormError('Alamat lengkap minimal 5 karakter.');
      return;
    }
    if (cleanWa && !isValidWaOptional(cleanWa)) {
      setFormError('Format nomor WhatsApp cabang tidak valid (contoh: 081234567890).');
      return;
    }
    if (cleanMaps && !/^https?:\/\/.+/i.test(cleanMaps)) {
      setFormError('Link Google Maps harus diawali http:// atau https://.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(form.jam_buka) || !/^\d{2}:\d{2}$/.test(form.jam_tutup)) {
      setFormError('Jam buka dan jam tutup wajib diisi dengan format yang valid.');
      return;
    }
    if (form.jam_tutup <= form.jam_buka) {
      setFormError('Jam tutup harus lebih lambat daripada jam buka.');
      return;
    }
    if (!/^\d+$/.test(blokStr)) {
      setFormError('Jumlah blok waktu harus berupa angka bulat positif.');
      return;
    }
    const blokNum = Number.parseInt(blokStr, 10);
    if (!Number.isFinite(blokNum) || blokNum < 1 || blokNum > 24) {
      setFormError('Jumlah blok waktu harus antara 1 sampai 24 blok.');
      return;
    }
    if (!form.hari_operasional.trim()) {
      setFormError('Pilih minimal 1 hari operasional.');
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        const res = await api.patch(`/branches/${editing.id}`, {
          nama_cabang: cleanName,
          tipe: form.tipe,
          kota: cleanKota,
          alamat: cleanAlamat,
          no_whatsapp: cleanWa,
          foto_url: form.foto_url.trim(),
          maps_url: cleanMaps,
          jam_buka: form.jam_buka,
          jam_tutup: form.jam_tutup,
          jumlah_blok_waktu: blokNum,
          hari_operasional: form.hari_operasional,
        });
        setNotice(res.data?.message || 'Cabang diperbarui.');
      } else {
        const res = await api.post('/branches', {
          ...form,
          kode_cabang: cleanCode,
          nama_cabang: cleanName,
          kota: cleanKota,
          alamat: cleanAlamat,
          no_whatsapp: cleanWa,
          foto_url: form.foto_url.trim(),
          maps_url: cleanMaps,
          jumlah_blok_waktu: blokNum,
        });
        setNotice(res.data?.message || 'Cabang baru ditambahkan.');
      }
      setShowModal(false);
      await fetchBranches();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Gagal menyimpan data cabang.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (b: BranchItem) => {
    setError('');
    try {
      await api.patch(`/branches/${b.id}`, { is_active: !b.is_active });
      setNotice(`Cabang ${b.nama_cabang} ${!b.is_active ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await fetchBranches();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status cabang.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
              EKSPANSI &amp; OPERASIONAL CABANG
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-[#18212c] text-amber-300 border border-[#18212c]">
              {canManage ? 'OWNER KHUSUS' : 'VIEW-ONLY'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            {canManage ? 'KELOLA CABANG' : 'DAFTAR CABANG'}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Kelola cabang pusat dan seluruh cabang Studio Cukur beserta jam operasional masing-masing.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 transition-all hover:scale-105 active:scale-95 flex items-center gap-2 self-start sm:self-auto"
          >
            <span className="material-symbols-outlined text-[18px]">add_business</span>
            <span>Tambah Cabang</span>
          </button>
        )}
      </div>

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

      {loading ? (
        <div className="p-8 rounded-2xl bg-[#1c2432]/95 border border-white/15 text-slate-300 text-sm text-center">
          Memuat daftar cabang...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {branches.map((b) => (
            <div
              key={b.id}
              className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white shadow-xl flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-white/10 border border-white/15 text-[10px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
                        {b.kode_cabang}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/10 border border-white/15 text-[10px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
                        {b.tipe === 'Pusat' ? 'Pusat' : 'Cabang'}
                      </span>
                    </div>
                    <h3 className="font-headline font-black text-base text-white mt-2">{b.nama_cabang}</h3>
                    <p className="text-xs text-[#9cb4cc] font-semibold">{b.kota}</p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[9px] font-headline font-black uppercase border ${
                      b.is_active
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {b.is_active ? 'AKTIF' : 'NONAKTIF'}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{b.alamat}</p>

                <div className="rounded-xl bg-[#121822] border border-white/10 p-3 space-y-1.5 text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Jam Operasional:</span>
                    <span className="font-bold text-white">{b.jam_buka} – {b.jam_tutup} WIB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Hari Buka:</span>
                    <span className="font-bold text-white">{formatHari(b.hari_operasional)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Kapasitas Blok:</span>
                    <span className="font-bold text-white">{b.jumlah_blok_waktu} Blok / Hari</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Kapster Aktif:</span>
                    <span className="font-bold text-[#9cb4cc]">{b.jumlah_kapster ?? 0} Orang</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Rating Cabang:</span>
                    <span className="font-bold text-amber-300">
                      {b.avg_rating ? `★ ${b.avg_rating} (${b.review_count})` : 'Belum ada ulasan'}
                    </span>
                  </div>
                </div>
              </div>

              {canManage && (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => openEdit(b)}
                    title={`Edit ${b.nama_cabang}`}
                    aria-label={`Edit ${b.nama_cabang}`}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all cursor-pointer active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[17px]">edit</span>
                  </button>
                  {b.tipe !== 'Pusat' && (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(b)}
                      title={b.is_active ? 'Nonaktifkan Cabang' : 'Aktifkan Cabang'}
                      aria-label={`${b.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${b.nama_cabang}`}
                      className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                        b.is_active
                          ? 'bg-white/10 hover:bg-[#9e3546]/35 border-white/10 hover:border-[#c97885]/40 text-slate-300 hover:text-[#f0c4cb]'
                          : 'bg-white/10 hover:bg-emerald-500/25 border-white/10 hover:border-emerald-400/40 text-slate-300 hover:text-emerald-200'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        {b.is_active ? 'block' : 'check_circle'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {canManage && showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-black text-base uppercase">
                {editing ? 'Edit Cabang' : 'Tambah Cabang'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                {formError}
              </div>
            )}

            <form noValidate onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Kode Cabang</label>
                  <input
                    type="text"
                    disabled={Boolean(editing)}
                    value={form.kode_cabang}
                    onChange={(e) => setForm({ ...form, kode_cabang: e.target.value.toUpperCase() })}
                    placeholder="CBG-SMG"
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Tipe Cabang</label>
                  <select
                    value={form.tipe}
                    onChange={(e) => setForm({ ...form, tipe: e.target.value as any })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  >
                    <option value="Cabang">Cabang</option>
                    <option value="Pusat">Pusat</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Nama Cabang</label>
                  <input
                    type="text"
                    value={form.nama_cabang}
                    onChange={(e) => setForm({ ...form, nama_cabang: e.target.value })}
                    placeholder="Studio Cukur Cabang Semarang"
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Kota</label>
                  <input
                    type="text"
                    value={form.kota}
                    onChange={(e) => setForm({ ...form, kota: e.target.value })}
                    placeholder="Semarang"
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Alamat Lengkap</label>
                <textarea
                  rows={2}
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  placeholder="Jl. Pandanaran No. 10..."
                  className="w-full p-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">No. WhatsApp Cabang</label>
                <input
                  type="tel"
                  value={form.no_whatsapp}
                  onChange={(e) => setForm({ ...form, no_whatsapp: e.target.value })}
                  placeholder="081234567890"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">URL Foto Cabang</label>
                  <input
                    type="text"
                    value={form.foto_url}
                    onChange={(e) => setForm({ ...form, foto_url: e.target.value })}
                    placeholder="/images/branches/cabang-solo.jpg"
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Link Google Maps</label>
                  <input
                    type="text"
                    value={form.maps_url}
                    onChange={(e) => setForm({ ...form, maps_url: e.target.value })}
                    placeholder="https://maps.google.com/..."
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Jam Buka</label>
                  <input
                    type="time"
                    value={form.jam_buka}
                    onChange={(e) => setForm({ ...form, jam_buka: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Jam Tutup</label>
                  <input
                    type="time"
                    value={form.jam_tutup}
                    onChange={(e) => setForm({ ...form, jam_tutup: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Jumlah Blok</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.jumlah_blok_waktu}
                    onChange={(e) => setForm({ ...form, jumlah_blok_waktu: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1.5">Hari Operasional</label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(HARI_MAP).map(([num, label]) => {
                    const active = form.hari_operasional.split(',').map((s) => s.trim()).includes(num);
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => toggleDay(num)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase cursor-pointer border ${
                          active
                            ? 'bg-white text-neutral-900 border-white'
                            : 'bg-[#0f141c] text-slate-300 border-white/15'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 text-white font-bold uppercase cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-white text-neutral-900 font-headline font-black uppercase cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Cabang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

