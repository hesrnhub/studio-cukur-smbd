import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { tanggalHariIni } from '../../lib/jam';
import { studio } from '../../data/studio';

type JenisTutup = 'Libur Nasional' | 'Cuti Bersama' | 'Manual';

interface ClosedDateItem {
  tanggal: string;
  hari: string;
  jenis: JenisTutup;
  keterangan: string;
}

const KATEGORI_OPTIONS: Array<{ value: JenisTutup; label: string }> = [
  { value: 'Manual', label: 'Lainnya' },
  { value: 'Libur Nasional', label: 'Libur Hari Raya / Nasional' },
  { value: 'Cuti Bersama', label: 'Cuti Bersama' },
];

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatTanggalPendek(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  if (!y || !m || !d) return yyyyMmDd;
  return `${String(d).padStart(2, '0')} ${BULAN_PENDEK[m - 1] || ''} ${y}`;
}

function addYearsDateStr(yyyyMmDd: string, years: number): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  if (!y || !m || !d) return yyyyMmDd;
  return new Date(Date.UTC(y + years, m - 1, d)).toISOString().slice(0, 10);
}

function isValidYyyyMmDd(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function countDateRangeDays(startStr: string, endStr?: string): number {
  if (!endStr || endStr <= startStr) return 1;
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  return Math.floor((end - start) / 86400000) + 1;
}

function enumerateDateRange(startStr: string, endStr?: string): string[] {
  if (!endStr || endStr <= startStr) return [startStr];
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  const result: string[] = [];
  for (let t = start; t <= end && result.length < 31; t += 86400000) {
    result.push(new Date(t).toISOString().slice(0, 10));
  }
  return result;
}

function kategoriBadgeLabel(jenis: string): string {
  if (jenis === 'Libur Nasional') return 'LIBUR HARI RAYA / NASIONAL';
  if (jenis === 'Cuti Bersama') return 'CUTI BERSAMA';
  return 'LAINNYA / MANUAL';
}

export default function AdminJadwalLiburView() {
  const { user } = useAuth();
  const canManage = String(user?.role || '').toLowerCase() === 'admin' && Boolean(user?.isOwner);

  const todayStr = useMemo(() => tanggalHariIni(), []);
  const maxDateStr = useMemo(() => addYearsDateStr(todayStr, 2), [todayStr]);

  const [closedDates, setClosedDates] = useState<ClosedDateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState<{ message: string; variant: 'success' | 'danger' } | null>(null);
  const [affectedBookings, setAffectedBookings] = useState<any[]>([]);

  // Status penerimaan antrean saat ini (Gerbang Antrean)
  const [bukaSekarang, setBukaSekarang] = useState<boolean | null>(null);
  const [statusReason, setStatusReason] = useState<string | null>(null);
  const [jamBuka, setJamBuka] = useState('08.00');
  const [jamTutup, setJamTutup] = useState('12.30');
  const [statusBusy, setStatusBusy] = useState(false);

  // Form Atur Libur Khusus
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [jenis, setJenis] = useState<JenisTutup>('Manual');
  const [keterangan, setKeterangan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modal Edit Libur
  const [editingItem, setEditingItem] = useState<ClosedDateItem | null>(null);
  const [editTanggal, setEditTanggal] = useState('');
  const [editJenis, setEditJenis] = useState<JenisTutup>('Manual');
  const [editKeterangan, setEditKeterangan] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  // Modal Konfirmasi Hapus
  const [deletingItem, setDeletingItem] = useState<ClosedDateItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isClosedManuallyToday = useMemo(
    () => closedDates.some((d) => d.tanggal === todayStr),
    [closedDates, todayStr]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [opRes, liveRes] = await Promise.all([
        api.get('/queues/operational', { params: { dari: '2020-01-01' } }),
        api.get('/queues/live').catch(() => null),
      ]);
      const rows = Array.isArray(opRes.data?.data) ? opRes.data.data : [];
      setClosedDates([...rows].sort((a, b) => b.tanggal.localeCompare(a.tanggal)));

      if (liveRes?.data) {
        const isOpenNow =
          typeof liveRes.data.buka_sekarang === 'boolean'
            ? liveRes.data.buka_sekarang
            : Boolean(liveRes.data.buka);
        setBukaSekarang(isOpenNow);
        setStatusReason(isOpenNow ? null : liveRes.data.alasan_tutup || 'Di luar jam operasional');
        if (liveRes.data.jam_buka) setJamBuka(String(liveRes.data.jam_buka).replace(':', '.'));
        if (liveRes.data.jam_tutup) setJamTutup(String(liveRes.data.jam_tutup).replace(':', '.'));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat pengaturan jadwal dan tanggal libur.');
      setClosedDates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleToggleGate = async () => {
    if (statusBusy) return;
    setStatusBusy(true);
    setError('');
    setNotice(null);
    const willReopen = isClosedManuallyToday;
    try {
      await api.post('/queues/operational', {
        tanggal: todayStr,
        buka: willReopen,
        ...(!willReopen
          ? {
            jenis: 'Manual',
            keterangan: 'Ditutup sementara dari halaman Jadwal & Libur',
          }
          : {}),
      });
      setNotice({
        message: willReopen
          ? 'Penutupan manual hari ini dibuka kembali.'
          : 'Penerimaan antrean hari ini ditutup manual.',
        variant: willReopen ? 'success' : 'danger',
      });
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status penerimaan antrean.');
    } finally {
      setStatusBusy(false);
    }
  };

  const handleResetDraft = () => {
    setTanggalMulai('');
    setTanggalSelesai('');
    setJenis('Manual');
    setKeterangan('');
    setFormError('');
    setError('');
  };

  const handleApplyHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setError('');
    setNotice(null);
    setAffectedBookings([]);

    if (!tanggalMulai) {
      setFormError('Pilih tanggal mulai libur terlebih dahulu.');
      return;
    }
    if (!isValidYyyyMmDd(tanggalMulai)) {
      setFormError('Format tanggal mulai libur tidak valid.');
      return;
    }
    if (tanggalMulai < todayStr) {
      setFormError('Tanggal mulai libur tidak boleh berada di masa lampau.');
      return;
    }
    if (tanggalMulai > maxDateStr) {
      setFormError(`Tanggal mulai libur tidak masuk akal (maksimal 2 tahun ke depan, s.d. ${formatTanggalPendek(maxDateStr)}).`);
      return;
    }
    if (tanggalSelesai) {
      if (!isValidYyyyMmDd(tanggalSelesai)) {
        setFormError('Format tanggal selesai libur tidak valid.');
        return;
      }
      if (tanggalSelesai < todayStr) {
        setFormError('Tanggal selesai libur tidak boleh berada di masa lampau.');
        return;
      }
      if (tanggalSelesai < tanggalMulai) {
        setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
        return;
      }
      if (tanggalSelesai > maxDateStr) {
        setFormError(`Tanggal selesai libur tidak masuk akal (maksimal 2 tahun ke depan, s.d. ${formatTanggalPendek(maxDateStr)}).`);
        return;
      }
      if (countDateRangeDays(tanggalMulai, tanggalSelesai) > 30) {
        setFormError('Rentang libur khusus maksimal 30 hari dalam sekali pengajuan.');
        return;
      }
    }
    const cleanKet = keterangan.trim();
    if (cleanKet.length < 3) {
      setFormError('Keterangan minimal 3 karakter.');
      return;
    }

    const datesToClose = enumerateDateRange(tanggalMulai, tanggalSelesai || undefined);
    const existingSet = new Set(closedDates.map((d) => d.tanggal));
    const duplicateDates = datesToClose.filter((tgl) => existingSet.has(tgl));
    if (duplicateDates.length > 0) {
      const formattedList = duplicateDates.map(formatTanggalPendek).join(', ');
      setFormError(
        `Tanggal ${formattedList} sudah ditetapkan sebagai hari libur. Gunakan tombol Edit pada tabel untuk mengubahnya.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const affectedAll: any[] = [];
      for (const tgl of datesToClose) {
        const res = await api.post('/queues/operational', {
          tanggal: tgl,
          buka: false,
          jenis,
          keterangan: cleanKet,
        });
        if (Array.isArray(res.data?.data?.terdampak)) {
          affectedAll.push(...res.data.data.terdampak);
        }
      }
      setAffectedBookings(affectedAll);
      setNotice({
        message:
          datesToClose.length > 1
            ? `${datesToClose.length} tanggal libur berhasil diterapkan.`
            : `Libur tanggal ${formatTanggalPendek(tanggalMulai)} berhasil diterapkan.`,
        variant: 'success',
      });
      handleResetDraft();
      await loadData();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Gagal menerapkan tanggal libur.');
      await loadData().catch(() => undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopenDate = async (tgl: string) => {
    setError('');
    setNotice(null);
    try {
      const res = await api.post('/queues/operational', {
        tanggal: tgl,
        buka: true,
      });
      setNotice({
        message: res.data?.message || `Tanggal ${formatTanggalPendek(tgl)} berhasil dibuka kembali.`,
        variant: 'success',
      });
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal membuka kembali tanggal.');
    }
  };

  const openEditModal = (item: ClosedDateItem) => {
    setEditingItem(item);
    setEditTanggal(item.tanggal);
    setEditJenis(item.jenis);
    setEditKeterangan(item.keterangan);
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    if (!editTanggal) {
      setEditError('Pilih tanggal libur terlebih dahulu.');
      return;
    }
    if (!isValidYyyyMmDd(editTanggal)) {
      setEditError('Format tanggal libur tidak valid.');
      return;
    }
    if (editTanggal < todayStr) {
      setEditError('Tanggal libur tidak boleh berada di masa lampau.');
      return;
    }
    if (editTanggal > maxDateStr) {
      setEditError(`Tanggal libur tidak masuk akal (maksimal 2 tahun ke depan, s.d. ${formatTanggalPendek(maxDateStr)}).`);
      return;
    }
    if (editTanggal !== editingItem.tanggal && closedDates.some((d) => d.tanggal === editTanggal)) {
      setEditError(`Tanggal ${formatTanggalPendek(editTanggal)} sudah ditetapkan sebagai hari libur.`);
      return;
    }

    const cleanKet = editKeterangan.trim();
    if (!cleanKet) {
      setEditError('Keterangan libur wajib diisi.');
      return;
    }
    if (cleanKet.length < 3) {
      setEditError('Keterangan minimal 3 karakter.');
      return;
    }
    setEditSubmitting(true);
    setEditError('');
    try {
      const dateChanged = editTanggal !== editingItem.tanggal;
      await api.post('/queues/operational', {
        tanggal: editTanggal,
        buka: false,
        ...(dateChanged ? {} : { perbarui: true }),
        jenis: editJenis,
        keterangan: cleanKet,
      });
      if (dateChanged) {
        await api.post('/queues/operational', {
          tanggal: editingItem.tanggal,
          buka: true,
        });
      }
      setNotice({
        message: `Jadwal libur ${formatTanggalPendek(editTanggal)} berhasil diperbarui.`,
        variant: 'success',
      });
      setEditingItem(null);
      await loadData();
    } catch (err: any) {
      setEditError(err.response?.data?.message || 'Gagal memperbarui jadwal libur.');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteHoliday = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    setError('');
    try {
      await api.post('/queues/operational', {
        tanggal: deletingItem.tanggal,
        buka: true,
      });
      setNotice({
        message: `Data libur ${formatTanggalPendek(deletingItem.tanggal)} berhasil dihapus.`,
        variant: 'danger',
      });
      setDeletingItem(null);
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal menghapus data libur.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
          PENGATURAN OPERASIONAL
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
          JADWAL &amp; TANGGAL LIBUR
        </h1>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
          {error}
        </div>
      )}

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-2 ${notice.variant === 'danger'
            ? 'bg-[#28151a]/95 border-[#c97885]/40 text-[#f0c4cb]'
            : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
            }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-current opacity-80 hover:opacity-100 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
          {affectedBookings.length > 0 && (
            <div className="pt-1.5 border-t border-white/15">
              <p className="font-bold text-amber-300">Booking terdampak ({affectedBookings.length}):</p>
              <ul className="list-disc pl-4 space-y-0.5 mt-1">
                {affectedBookings.map((b, i) => (
                  <li key={i}>
                    {b.nomor} — {b.nama} ({b.no_whatsapp || '-'})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Top 2 Columns: Status Penerimaan & Atur Libur Khusus */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Card 1: GERBANG ANTREAN / STATUS PENERIMAAN SAAT INI */}
        <div className="lg:col-span-5 lg:min-h-[468px] flex flex-col justify-between metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 shadow-2xl space-y-5 text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_24px_50px_rgba(0,0,0,0.4),0_0_24px_rgba(155,183,212,0.2)]">
          <div>
            <span className="block text-[10px] font-headline font-bold uppercase tracking-widest text-slate-400">
              GERBANG ANTREAN
            </span>
            <h2 className="font-headline font-black text-sm sm:text-base uppercase tracking-wider text-white mt-0.5">
              STATUS PENERIMAAN SAAT INI
            </h2>
          </div>

          <div className="rounded-xl bg-[#101620] border border-white/10 p-4 sm:p-5 space-y-3.5 transition-all duration-200 ease-out hover:border-slate-300/35 hover:bg-[#131b28] hover:shadow-[0_10px_24px_rgba(0,0,0,0.35),0_0_16px_rgba(155,183,212,0.15)] active:scale-[0.99]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-headline font-bold text-xs sm:text-sm text-white">
                  Tutup Penerimaan Antrean
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isClosedManuallyToday
                    ? 'Antrean hari ini ditutup manual'
                    : 'Antrean dibuka sesuai jadwal operasional'}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-2 py-0.5 rounded text-[9px] font-headline font-black uppercase tracking-wider border ${isClosedManuallyToday
                    ? 'bg-[#9e3546]/20 text-[#f0c4cb] border-[#c97885]/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                    }`}
                >
                  {isClosedManuallyToday ? 'DITUTUP' : 'BUKA'}
                </span>
                {canManage && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isClosedManuallyToday}
                    aria-label="Toggle tutup penerimaan antrean hari ini"
                    disabled={statusBusy}
                    onClick={handleToggleGate}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${isClosedManuallyToday ? 'bg-[#9e3546]' : 'bg-emerald-600'
                      }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${isClosedManuallyToday ? 'translate-x-6' : 'translate-x-1'
                        }`}
                    />
                  </button>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-[10px] font-headline font-bold uppercase tracking-wider">
              <span className="text-slate-400">STATUS SAAT INI :</span>
              <span
                className={
                  isClosedManuallyToday
                    ? 'text-[#e08a98]'
                    : bukaSekarang
                      ? 'text-emerald-400'
                      : 'text-[#9cb4cc]'
                }
              >
                {isClosedManuallyToday
                  ? 'DITUTUP MANUAL HARI INI'
                  : bukaSekarang === null
                    ? '...'
                    : bukaSekarang
                      ? 'BUKA / MENERIMA ANTREAN'
                      : `${(statusReason || 'DI LUAR JAM OPERASIONAL').toUpperCase()} (${jamBuka}–${jamTutup})`}
              </span>
            </div>
          </div>

          {/* Jam Operasional Rutin */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline font-black text-xs uppercase tracking-wider text-white">
                JAM OPERASIONAL RUTIN
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/15 text-[9px] font-headline font-bold uppercase tracking-wider text-slate-300">
                POLA TETAP
              </span>
            </div>

            <div className="rounded-xl bg-[#101620] border border-white/10 divide-y divide-white/5 text-xs transition-all duration-200 ease-out hover:border-slate-300/35 hover:shadow-[0_10px_24px_rgba(0,0,0,0.35),0_0_16px_rgba(155,183,212,0.15)]">
              <div className="px-4 py-3.5 flex items-center justify-between gap-2 transition-colors hover:bg-white/[0.04]">
                <div className="flex items-center gap-2.5 font-headline font-bold text-white">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  <span>{studio.hariBuka.toUpperCase()}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-headline font-bold text-[#9cb4cc] tabular-nums">
                    {jamBuka} – {jamTutup} WIB
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/35 text-[9px] font-headline font-black uppercase text-emerald-300">
                    BUKA
                  </span>
                </div>
              </div>
              {['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU']
                .filter((_, idx) => !studio.hariBukaIndex.includes(idx))
                .map((dayName) => (
                <div key={dayName} className="px-4 py-3 flex items-center justify-between gap-2 text-slate-300 transition-colors hover:bg-white/[0.04]">
                  <div className="flex items-center gap-2.5 font-headline font-bold text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-slate-500" />
                    <span>{dayName}</span>
                  </div>
                  <span className="text-[10px] font-headline font-bold uppercase tracking-wider text-slate-400">
                    LIBUR RUTIN
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: INTERVENSI JADWAL / ATUR LIBUR KHUSUS */}
        <form
          noValidate
          onSubmit={handleApplyHoliday}
          className="lg:col-span-7 lg:self-stretch metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 shadow-2xl flex flex-col gap-4 text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_24px_50px_rgba(0,0,0,0.4),0_0_24px_rgba(155,183,212,0.2)]"
        >
          <div>
            <span className="block text-[10px] font-headline font-bold uppercase tracking-widest text-slate-400">
              INTERVENSI JADWAL
            </span>
            <h2 className="font-headline font-black text-sm sm:text-base uppercase tracking-wider text-white mt-0.5">
              ATUR LIBUR KHUSUS
            </h2>
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs flex items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-[#e08a98]">error</span>
                <span>{formError}</span>
              </div>
              <button
                type="button"
                onClick={() => setFormError('')}
                className="text-[#e08a98] hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-headline font-bold uppercase tracking-wider text-[10px] text-slate-300 mb-1.5">
                TANGGAL MULAI LIBUR
              </label>
              <input
                type="date"
                required
                min={todayStr}
                max={maxDateStr}
                value={tanggalMulai}
                onChange={(e) => {
                  setTanggalMulai(e.target.value);
                  if (formError) setFormError('');
                  if (tanggalSelesai && e.target.value > tanggalSelesai) {
                    setTanggalSelesai('');
                  }
                }}
                className="w-full h-10 px-3 rounded-xl bg-[#101620] border border-white/15 text-white [color-scheme:dark] focus:outline-none focus:border-[#9cb4cc]"
              />
            </div>

            <div>
              <label className="block font-headline font-bold uppercase tracking-wider text-[10px] text-slate-300 mb-1.5">
                TANGGAL SELESAI (OPSIONAL)
              </label>
              <input
                type="date"
                min={tanggalMulai || todayStr}
                max={maxDateStr}
                value={tanggalSelesai}
                onChange={(e) => {
                  setTanggalSelesai(e.target.value);
                  if (formError) setFormError('');
                }}
                className="w-full h-10 px-3 rounded-xl bg-[#101620] border border-white/15 text-white [color-scheme:dark] focus:outline-none focus:border-[#9cb4cc]"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-headline font-bold uppercase tracking-wider text-[10px] text-slate-300 mb-1.5">
              KATEGORI
            </label>
            <select
              value={jenis}
              onChange={(e) => setJenis(e.target.value as JenisTutup)}
              className="w-full h-10 px-3 rounded-xl bg-[#101620] border border-white/15 text-white cursor-pointer focus:outline-none focus:border-[#9cb4cc]"
            >
              {KATEGORI_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs">
            <label className="block font-headline font-bold uppercase tracking-wider text-[10px] text-slate-300 mb-1.5">
              KETERANGAN
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={keterangan}
              onChange={(e) => {
                setKeterangan(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Contoh: Renovasi studio & maintenance"
              className="w-full h-10 px-3 rounded-xl bg-[#101620] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#9cb4cc]"
            />
            <span className="block mt-1.5 text-[10px] text-slate-400">
              {keterangan.length}/150 karakter
            </span>
          </div>

          {canManage ? (
            <div className="flex flex-wrap items-center justify-end gap-3 pt-1 lg:mt-auto">
              <button
                type="button"
                onClick={handleResetDraft}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-headline font-bold uppercase tracking-wider text-slate-300 hover:text-white cursor-pointer transition-all active:scale-95"
              >
                RESET DRAFT
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 font-headline font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:hover:scale-100"
              >
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>{submitting ? 'MEMPROSES...' : 'TERAPKAN LIBUR'}</span>
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-400 lg:mt-auto">
              Mode lihat saja: Staff tidak dapat mengubah jadwal operasional atau libur. Hubungi Owner untuk perubahan jadwal.
            </div>
          )}
        </form>
      </div>

      {/* Bottom Table: RIWAYAT & RENCANA LIBUR KHUSUS */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl transition-all duration-300 ease-out hover:border-slate-300/35 hover:shadow-[0_24px_50px_rgba(0,0,0,0.42),0_0_24px_rgba(155,183,212,0.16)]">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <h3 className="font-headline font-black text-xs sm:text-sm text-white uppercase tracking-wider">
            RIWAYAT &amp; RENCANA LIBUR KHUSUS ({closedDates.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat daftar tanggal tutup...</div>
        ) : closedDates.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            Belum ada tanggal libur / tutup khusus di database.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3.5">Tanggal / Periode</th>
                  <th className="px-4 py-3.5">Keterangan</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  {canManage && <th className="px-5 py-3.5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {closedDates.map((d) => {
                  const isPast = d.tanggal < todayStr;
                  return (
                    <tr key={d.tanggal} className="hover:bg-white/5 transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="font-headline font-bold text-white">
                          {formatTanggalPendek(d.tanggal)}
                        </div>
                        <div className="text-[11px] text-slate-400">{d.hari}</div>
                      </td>
                      <td className="px-4 py-4 text-slate-200">{d.keterangan}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[#101620] border border-white/15 text-[10px] font-headline font-bold uppercase tracking-wider text-slate-200">
                          {kategoriBadgeLabel(d.jenis)}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isPast}
                              title={isPast ? 'Tanggal yang sudah lewat tidak dapat dibuka kembali' : 'Buka Kembali'}
                              onClick={() => handleReopenDate(d.tanggal)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer transition-all active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              Buka Kembali
                            </button>
                            <button
                              type="button"
                              disabled={isPast}
                              title={isPast ? 'Tanggal yang sudah lewat tidak dapat diubah' : 'Edit'}
                              onClick={() => openEditModal(d)}
                              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer transition-all active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingItem(d)}
                              title="Hapus"
                              aria-label={`Hapus libur ${d.tanggal}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#9e3546]/20 hover:bg-[#9e3546]/35 border border-[#c97885]/40 text-[#f0c4cb] text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer transition-all active:scale-95"
                            >
                              <span className="material-symbols-outlined text-[15px]">delete</span>
                              <span>Hapus</span>
                            </button>
                          </div>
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

      {/* Modal Edit Libur */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => !editSubmitting && setEditingItem(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-headline font-black text-base uppercase">Edit Libur Khusus</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {editingItem.hari}, {formatTanggalPendek(editingItem.tanggal)}
                </p>
              </div>
              <button
                type="button"
                disabled={editSubmitting}
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                {editError}
              </div>
            )}

            <form noValidate onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Tanggal Libur</label>
                <input
                  type="date"
                  min={todayStr}
                  max={maxDateStr}
                  value={editTanggal}
                  onChange={(e) => setEditTanggal(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Kategori</label>
                <select
                  value={editJenis}
                  onChange={(e) => setEditJenis(e.target.value as JenisTutup)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white cursor-pointer"
                >
                  {KATEGORI_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Keterangan</label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={editKeterangan}
                  onChange={(e) => setEditKeterangan(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
                <span className="block mt-1 text-[10px] text-slate-400">
                  {editKeterangan.length}/150 karakter
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={editSubmitting}
                  onClick={() => setEditingItem(null)}
                  className="h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 font-bold text-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="h-10 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 font-headline font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {editSubmitting ? 'MENYIMPAN...' : 'SIMPAN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Libur */}
      {deletingItem && (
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
              <h3 className="font-headline font-black text-base uppercase text-white">Hapus Jadwal Libur?</h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Hapus jadwal libur tanggal{' '}
                <strong className="text-white">{formatTanggalPendek(deletingItem.tanggal)}</strong> (
                {deletingItem.keterangan})?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingItem(null)}
                className="h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteHoliday}
                className="h-10 rounded-xl bg-[#9e3546] hover:bg-[#b03f52] border border-[#c97885]/40 text-white font-headline font-black text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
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
