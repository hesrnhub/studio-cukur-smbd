import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface BarberItem {
  id: string;
  branch_id: string;
  nama_cabang: string;
  kota: string;
  nama_kapster: string;
  spesialisasi: string;
  no_whatsapp: string;
  pengalaman_tahun: number;
  bio: string;
  is_active: boolean;
  avg_rating: number | null;
  review_count: number;
  total_layanan: number;
}

interface BranchOption {
  id: string;
  nama_cabang: string;
  kota: string;
}

export default function AdminKapsterView() {
  const { user } = useAuth();
  const isOwner = String(user?.role || '').toLowerCase() === 'admin' && Boolean(user?.isOwner);
  const [barbers, setBarbers] = useState<BarberItem[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [filterBranch, setFilterBranch] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<BarberItem | null>(null);
  const [form, setForm] = useState({
    branch_id: '',
    nama_kapster: '',
    spesialisasi: '',
    no_whatsapp: '',
    pengalaman_tahun: '2',
    bio: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [barRes, brRes] = await Promise.all([
        api.get('/barbers', {
          params: {
            all: 'true',
            ...(filterBranch !== 'all' ? { branch_id: filterBranch } : {}),
          },
        }),
        api.get('/branches', { params: { all: 'true' } }),
      ]);
      setBarbers(Array.isArray(barRes.data?.data) ? barRes.data.data : []);
      const brList = Array.isArray(brRes.data?.data) ? brRes.data.data : [];
      setBranches(brList);
      if (brList.length > 0) {
        setForm((f) => (f.branch_id ? f : { ...f, branch_id: brList[0].id }));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat daftar kapster.');
    } finally {
      setLoading(false);
    }
  }, [filterBranch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      branch_id: branches[0]?.id || '',
      nama_kapster: '',
      spesialisasi: 'Fade & Classic Cut',
      no_whatsapp: '',
      pengalaman_tahun: '2',
      bio: '',
    });
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (b: BarberItem) => {
    setEditing(b);
    setForm({
      branch_id: b.branch_id,
      nama_kapster: b.nama_kapster,
      spesialisasi: b.spesialisasi,
      no_whatsapp: b.no_whatsapp || '',
      pengalaman_tahun: String(b.pengalaman_tahun ?? 0),
      bio: b.bio || '',
    });
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const cleanName = form.nama_kapster.trim();
    const cleanSpec = form.spesialisasi.trim();
    const cleanWa = form.no_whatsapp.trim();
    const expStr = String(form.pengalaman_tahun ?? '').trim();

    if (!form.branch_id) {
      setFormError('Pilih cabang penempatan terlebih dahulu.');
      return;
    }
    if (!cleanName) {
      setFormError('Nama kapster wajib diisi.');
      return;
    }
    if (cleanName.length < 2 || cleanName.length > 80) {
      setFormError('Nama kapster harus 2 sampai 80 karakter.');
      return;
    }
    if (!cleanSpec || cleanSpec.length < 2) {
      setFormError('Spesialisasi wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!/^\d+$/.test(expStr)) {
      setFormError('Pengalaman (tahun) harus berupa angka bulat minimal 0.');
      return;
    }
    const expNum = Number.parseInt(expStr, 10);
    if (!Number.isFinite(expNum) || expNum < 0 || expNum > 50) {
      setFormError('Pengalaman harus antara 0 sampai 50 tahun.');
      return;
    }
    if (cleanWa) {
      const digits = cleanWa.replace(/[\s\-()+]/g, '');
      const normalized = digits.startsWith('62')
        ? digits
        : digits.startsWith('0')
          ? `62${digits.slice(1)}`
          : digits.startsWith('8')
            ? `62${digits}`
            : digits;
      if (!/^\d+$/.test(digits) || !/^628\d{8,12}$/.test(normalized)) {
        setFormError('Format nomor WhatsApp tidak valid (contoh: 081234567890).');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editing) {
        const res = await api.patch(`/barbers/${editing.id}`, {
          ...form,
          nama_kapster: cleanName,
          spesialisasi: cleanSpec,
          no_whatsapp: cleanWa,
          pengalaman_tahun: expNum,
        });
        setNotice(res.data?.message || 'Data kapster diperbarui.');
      } else {
        const res = await api.post('/barbers', {
          ...form,
          nama_kapster: cleanName,
          spesialisasi: cleanSpec,
          no_whatsapp: cleanWa,
          pengalaman_tahun: expNum,
        });
        setNotice(res.data?.message || 'Kapster baru ditambahkan.');
      }
      setShowModal(false);
      await fetchData();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Gagal menyimpan data kapster.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (b: BarberItem) => {
    try {
      await api.patch(`/barbers/${b.id}`, { is_active: !b.is_active });
      setNotice(`Kapster ${b.nama_kapster} ${!b.is_active ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status kapster.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            TIM BARBER &amp; STYLING
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            MANAJEMEN KAPSTER
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Kelola kapster per cabang agar pelanggan dapat memilih stylist favorit saat booking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={filterBranch}
            onChange={(e) => setFilterBranch(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#1c2432] border border-white/15 text-white text-xs font-semibold"
          >
            <option value="all">Semua Cabang</option>
            {branches.map((br) => (
              <option key={br.id} value={br.id}>
                {br.nama_cabang}
              </option>
            ))}
          </select>

          {isOwner ? (
            <button
              type="button"
              onClick={openCreate}
              className="h-10 px-4 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">person_add</span>
              <span>Tambah Kapster</span>
            </button>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-[#18212c] border border-white/15 text-[10px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
              Edit Kapster Khusus Owner
            </span>
          )}
        </div>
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
          Memuat daftar kapster...
        </div>
      ) : barbers.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#1c2432]/95 border border-white/15 text-slate-400 text-sm text-center">
          Belum ada data kapster untuk filter ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {barbers.map((b) => (
            <div
              key={b.id}
              className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white shadow-xl flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#121822] border border-white/15 flex items-center justify-center text-[#9cb4cc]">
                      <span className="material-symbols-outlined text-2xl">content_cut</span>
                    </div>
                    <div>
                      <h3 className="font-headline font-black text-base text-white">{b.nama_kapster}</h3>
                      <p className="text-[11px] text-[#9cb4cc] font-semibold">{b.nama_cabang}</p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-headline font-black uppercase border ${
                      b.is_active
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {b.is_active ? 'AKTIF' : 'NONAKTIF'}
                  </span>
                </div>

                <div className="text-xs text-slate-300 space-y-1">
                  <div className="font-semibold text-white">{b.spesialisasi}</div>
                  {b.bio && <p className="text-slate-400 leading-relaxed">{b.bio}</p>}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-xl bg-[#121822] border border-white/10 p-2">
                    <span className="block text-[9px] text-slate-400 uppercase font-bold">Pengalaman</span>
                    <span className="font-headline font-black text-xs text-white">{b.pengalaman_tahun} Thn</span>
                  </div>
                  <div className="rounded-xl bg-[#121822] border border-white/10 p-2">
                    <span className="block text-[9px] text-slate-400 uppercase font-bold">Rating</span>
                    <span className="font-headline font-black text-xs text-amber-300">
                      {b.avg_rating ? `★ ${b.avg_rating}` : '-'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#121822] border border-white/10 p-2">
                    <span className="block text-[9px] text-slate-400 uppercase font-bold">Selesai</span>
                    <span className="font-headline font-black text-xs text-[#9cb4cc]">{b.total_layanan}x</span>
                  </div>
                </div>
              </div>

              {isOwner && (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => openEdit(b)}
                    title={`Edit ${b.nama_kapster}`}
                    aria-label={`Edit ${b.nama_kapster}`}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all cursor-pointer active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[17px]">edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(b)}
                    title={b.is_active ? 'Nonaktifkan Kapster' : 'Aktifkan Kapster'}
                    aria-label={`${b.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${b.nama_kapster}`}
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
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-black text-base uppercase">
                {editing ? 'Edit Data Kapster' : 'Tambah Kapster Baru'}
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
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Cabang Penempatan</label>
                <select
                  value={form.branch_id}
                  onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                >
                  {branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.nama_cabang} ({br.kota})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Nama Kapster</label>
                <input
                  type="text"
                  value={form.nama_kapster}
                  onChange={(e) => setForm({ ...form, nama_kapster: e.target.value })}
                  placeholder="Contoh: Mas Arya"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Spesialisasi</label>
                <input
                  type="text"
                  value={form.spesialisasi}
                  onChange={(e) => setForm({ ...form, spesialisasi: e.target.value })}
                  placeholder="Fade, Perm, Classic Cut"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Pengalaman (Tahun)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.pengalaman_tahun}
                    onChange={(e) => setForm({ ...form, pengalaman_tahun: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">No. WhatsApp</label>
                  <input
                    type="tel"
                    value={form.no_whatsapp}
                    onChange={(e) => setForm({ ...form, no_whatsapp: e.target.value })}
                    placeholder="081234567890"
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Bio Singkat</label>
                <textarea
                  rows={2}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Keahlian khusus atau deskripsi singkat..."
                  className="w-full p-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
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
                  {submitting ? 'Menyimpan...' : 'Simpan Kapster'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

