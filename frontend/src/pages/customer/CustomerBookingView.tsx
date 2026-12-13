import { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { kategoriLayanan, namaKategoriSingkat, urutkanTreatmentPerKategori } from '../../lib/kategori';
import { tanggalHariIni } from '../../lib/jam';

interface Treatment {
  id: string;
  nama_treatment: string;
  deskripsi: string;
  harga: number;
  durasi: number;
  jumlah_blok: number | null;
}

interface SlotItem {
  blok: number;
  jam_mulai: string;
  jam_selesai: string;
  status: 'tersedia' | 'terisi' | 'terlewat' | 'ditutup' | 'belum_dibuka';
  is_mine?: boolean;
}

interface DateItem {
  id: string;
  day: string;
  date: string;
  month: string;
  year: string;
  badge?: string;
}

interface BranchOption {
  id: string;
  kode_cabang: string;
  nama_cabang: string;
  tipe: string;
  kota: string;
  alamat: string;
}

interface BarberOption {
  id: string;
  branch_id: string;
  nama_kapster: string;
  spesialisasi: string;
  pengalaman_tahun: number;
  avg_rating: number | null;
}

interface DateStatus {
  buka: boolean;
  alasan: string | null;
  tersedia: number;
  belumDibuka: number;
  total: number;
  loading: boolean;
}

function getWeekDaysWIB(weekOffset: number): DateItem[] {
  const days = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  const todayId = tanggalHariIni();
  const [ty, tm, td] = todayId.split('-').map(Number);
  const todayMs = Date.UTC(ty, tm - 1, td);
  const todayDow = new Date(todayMs).getUTCDay();
  const mondayMs = todayMs - ((todayDow + 6) % 7) * 86400000 + weekOffset * 7 * 86400000;
  const list: DateItem[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(mondayMs + i * 86400000);
    const id = d.toISOString().slice(0, 10);
    list.push({
      id,
      day: days[d.getUTCDay()],
      date: String(d.getUTCDate()).padStart(2, '0'),
      month: months[d.getUTCMonth()],
      year: String(d.getUTCFullYear()),
      badge: id === todayId ? 'HARI INI' : undefined,
    });
  }
  return list;
}

const STATUS_LABEL: Record<SlotItem['status'], string> = {
  tersedia: 'TERSEDIA',
  terisi: 'PENUH',
  terlewat: 'TERLEWAT',
  ditutup: 'TUTUP',
  belum_dibuka: 'BELUM DIBUKA',
};

function slotLabel(s: SlotItem): string {
  if (s.is_mine) return 'SLOT ANDA';
  return STATUS_LABEL[s.status] || String(s.status).toUpperCase();
}

function slotHint(s: SlotItem): string {
  if (s.is_mine) return 'Jadwal milik Anda';
  switch (s.status) {
    case 'tersedia':
      return 'Slot tersedia';
    case 'terisi':
      return 'Sudah dipesan';
    case 'terlewat':
      return 'Waktu sudah lewat';
    case 'ditutup':
      return 'Studio tutup';
    default:
      return 'Belum dibuka';
  }
}

export default function CustomerBookingView({
  preselectedTreatment,
  onSlotFull,
  onBookingSuccess,
}: {
  preselectedTreatment?: string | null;
  onSlotFull?: () => void;
  onBookingSuccess?: (bookingData: any) => void;
}) {
  const { user } = useAuth();
  const userName = user?.fullName || 'Pelanggan';

  const todayStr = useMemo(() => tanggalHariIni(), []);
  const [weekOffset, setWeekOffset] = useState(0);
  const dates = useMemo(() => getWeekDaysWIB(weekOffset), [weekOffset]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [selectedBarberId, setSelectedBarberId] = useState('');
  const [dateStatus, setDateStatus] = useState<Record<string, DateStatus>>({});
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loadingTreatments, setLoadingTreatments] = useState(true);
  const [selectedTreatmentId, setSelectedTreatmentId] = useState('');
  const [selectedDate, setSelectedDate] = useState(
    () => dates.find((d) => d.id === todayStr)?.id || dates[0].id
  );

  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [slotMeta, setSlotMeta] = useState<{
    buka: boolean;
    alasan_tutup: string | null;
    jam_buka: string;
    jam_tutup: string;
    menit_per_blok: number;
  }>({ buka: true, alasan_tutup: null, jam_buka: '08:00', jam_tutup: '12:30', menit_per_blok: 45 });
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [selectedBlok, setSelectedBlok] = useState<number | null>(null);
  const [hoveredBlok, setHoveredBlok] = useState<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Ambil daftar cabang aktif dan treatment aktif
  useEffect(() => {
    api.get('/branches')
      .then((res) => {
        const list: BranchOption[] = Array.isArray(res.data?.data) ? res.data.data : [];
        setBranches(list);
        if (list.length > 0) {
          setSelectedBranchId((prev) => prev || list[0].id);
        }
      })
      .catch(() => setBranches([]));

    api.get('/treatments')
      .then((res) => {
        const rawItems: Treatment[] = Array.isArray(res.data?.data) ? res.data.data : [];
        const items = urutkanTreatmentPerKategori(rawItems);
        setTreatments(items);
        if (items.length > 0) {
          const query = (preselectedTreatment || '').toLowerCase().trim();
          const matched = query
            ? items.find((t) => t.nama_treatment.toLowerCase().trim() === query)
            : null;
          const firstBookable = matched || items[0];
          setSelectedTreatmentId(firstBookable.id);
        }
      })
      .catch(() => setTreatments([]))
      .finally(() => setLoadingTreatments(false));
  }, [preselectedTreatment]);

  // Ambil daftar kapster aktif saat cabang berubah
  useEffect(() => {
    if (!selectedBranchId) {
      setBarbers([]);
      return;
    }
    setSelectedBarberId('');
    api.get('/barbers', { params: { branch_id: selectedBranchId } })
      .then((res) => setBarbers(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setBarbers([]));
  }, [selectedBranchId]);

  // Ambil status setiap tanggal pada minggu yang ditampilkan (buka/tutup/penuh)
  useEffect(() => {
    let active = true;
    const ids = dates.map((d) => d.id);
    setDateStatus((prev) => {
      const next: Record<string, DateStatus> = {};
      ids.forEach((id) => {
        next[id] = prev[id] || { buka: false, alasan: null, tersedia: 0, belumDibuka: 0, total: 0, loading: true };
      });
      return next;
    });

    Promise.all(
      ids.map(async (id) => {
        if (id < todayStr) {
          return [id, { buka: false, alasan: null, tersedia: 0, belumDibuka: 0, total: 0, loading: false }] as const;
        }
        try {
          const res = await api.get('/queues/slots', {
            params: { tanggal: id, ...(selectedBranchId ? { branch_id: selectedBranchId } : {}) },
          });
          const slots = Array.isArray(res.data?.data) ? res.data.data : [];
          return [
            id,
            {
              buka: Boolean(res.data?.buka),
              alasan: res.data?.alasan_tutup || null,
              tersedia: slots.filter((s: any) => s.status === 'tersedia').length,
              belumDibuka: slots.filter((s: any) => s.status === 'belum_dibuka').length,
              total: slots.length,
              loading: false,
            },
          ] as const;
        } catch {
          return [
            id,
            { buka: false, alasan: 'Gagal memuat status tanggal', tersedia: 0, belumDibuka: 0, total: 0, loading: false },
          ] as const;
        }
      })
    ).then((entries) => {
      if (!active) return;
      setDateStatus(Object.fromEntries(entries));
    });

    return () => {
      active = false;
    };
  }, [dates, todayStr, selectedBranchId]);

  // Pilih hari ini jika bisa dibooking; kalau tidak, tanggal tersedia pertama
  useEffect(() => {
    const isDateSelectable = (id: string): boolean => {
      if (id < todayStr) return false;
      const status = dateStatus[id];
      return Boolean(status && !status.loading && status.buka && status.tersedia > 0);
    };

    if (dates.length === 0) return;
    if (isDateSelectable(selectedDate)) return;

    const stillLoading = Object.values(dateStatus).some((s) => s.loading);
    if (stillLoading) {
      const today = dates.find((d) => d.id === todayStr);
      if (today && selectedDate !== today.id) setSelectedDate(today.id);
      return;
    }

    const firstAvailable = dates.find((d) => isDateSelectable(d.id));
    if (firstAvailable) {
      if (selectedDate !== firstAvailable.id) setSelectedDate(firstAvailable.id);
      return;
    }

    const firstNonPast = dates.find((d) => d.id >= todayStr);
    if (firstNonPast && selectedDate !== firstNonPast.id) setSelectedDate(firstNonPast.id);
  }, [dates, dateStatus, selectedDate, todayStr]);

  // Ambil daftar slot blok waktu berdasarkan tanggal dan cabang dari database
  useEffect(() => {
    setLoadingSlots(true);
    setSelectedBlok(null);
    setHoveredBlok(null);
    setError('');
    api.get('/queues/slots', {
      params: { tanggal: selectedDate, ...(selectedBranchId ? { branch_id: selectedBranchId } : {}) },
    })
      .then((res) => {
        setSlotMeta({
          buka: Boolean(res.data?.buka),
          alasan_tutup: res.data?.alasan_tutup || null,
          jam_buka: res.data?.jam_buka || '08:00',
          jam_tutup: res.data?.jam_tutup || '12:30',
          menit_per_blok: Number(res.data?.menit_per_blok) || 45,
        });
        setSlots(Array.isArray(res.data?.data) ? res.data.data : []);
      })
      .catch((err) => {
        setSlots([]);
        setError(err.response?.data?.message || 'Gagal memuat slot jadwal.');
      })
      .finally(() => setLoadingSlots(false));
  }, [selectedDate, selectedBranchId]);

  const selectedTreatment = treatments.find((t) => t.id === selectedTreatmentId);
  const neededBlocks = selectedTreatment
    ? Math.max(1, selectedTreatment.jumlah_blok ?? Math.ceil(selectedTreatment.durasi / slotMeta.menit_per_blok))
    : 1;

  const canStartAtIndex = (idx: number): boolean => {
    if (idx < 0 || idx + neededBlocks > slots.length) return false;
    for (let i = 0; i < neededBlocks; i++) {
      if (slots[idx + i]?.status !== 'tersedia') return false;
    }
    return true;
  };

  // Reset blok terpilih jika setelah ganti layanan ternyata slot sebelumnya tidak mencukupi
  useEffect(() => {
    if (selectedBlok === null) return;
    const idx = slots.findIndex((s) => s.blok === selectedBlok);
    const cukup =
      idx >= 0 &&
      idx + neededBlocks <= slots.length &&
      slots.slice(idx, idx + neededBlocks).every((s) => s.status === 'tersedia');
    if (!cukup) {
      setSelectedBlok(null);
    }
  }, [selectedBlok, neededBlocks, slots]);

  const selectedStartIndex = selectedBlok !== null ? slots.findIndex((s) => s.blok === selectedBlok) : -1;
  const selectedSlot = selectedStartIndex >= 0 ? slots[selectedStartIndex] : undefined;
  const selectedEndSlot =
    selectedStartIndex >= 0 && selectedStartIndex + neededBlocks - 1 < slots.length
      ? slots[selectedStartIndex + neededBlocks - 1]
      : selectedSlot;
  const selectedDateObj = dates.find((d) => d.id === selectedDate) || dates[0];
  const weekLabel = useMemo(() => {
    if (dates.length < 7) return '';
    const first = dates[0];
    const last = dates[6];
    return first.month === last.month && first.year === last.year
      ? `${first.month} ${first.year}`
      : `${first.month} ${first.year} – ${last.month} ${last.year}`;
  }, [dates]);
  const changeWeek = (offset: number) => {
    if (offset === weekOffset) return;
    const targetDates = getWeekDaysWIB(offset);
    const nextDefault = targetDates.find((d) => d.id >= todayStr) || targetDates[0];
    setWeekOffset(offset);
    if (nextDefault) setSelectedDate(nextDefault.id);
  };
  const jamBukaTampil = (slotMeta.jam_buka || '08:00').replace(':', '.');
  const jamTutupTampil = (slotMeta.jam_tutup || '12:30').replace(':', '.');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedTreatmentId) {
      setError('Pilih layanan terlebih dahulu.');
      return;
    }
    if (!selectedBlok) {
      setError('Pilih slot waktu yang tersedia terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/queues', {
        treatment_id: selectedTreatmentId,
        tanggal: selectedDate,
        blok: selectedBlok,
        ...(selectedBranchId ? { branch_id: selectedBranchId } : {}),
        ...(selectedBarberId ? { barber_id: selectedBarberId } : {}),
      });
      setSubmitting(false);
      if (onBookingSuccess) {
        onBookingSuccess({
          ...res.data?.data,
          treatment: selectedTreatment?.nama_treatment,
          harga: selectedTreatment?.harga,
        });
      }
    } catch (err: any) {
      setSubmitting(false);
      const msg = err.response?.data?.message || 'Gagal membuat booking.';
      setError(msg);
      if (err.response?.status === 409 && msg.toLowerCase().includes('terisi') && onSlotFull) {
        onSlotFull();
      }
    }
  };

  const selectedCardClass =
    'bg-gradient-to-br from-[#0b0f16] via-[#101620] to-[#080b10] border-2 border-[#c2d4e6] ring-2 ring-[#9cb4cc]/65 text-white shadow-[0_10px_28px_rgba(0,0,0,0.55),0_0_12px_rgba(208,224,240,0.75),0_0_28px_rgba(156,180,204,0.85),inset_0_0_16px_rgba(176,198,220,0.2)]';
  const selectedPillClass =
    'bg-[#8da6c1]/30 text-[#eef4fa] border border-[#c2d4e6]/80 shadow-[0_0_12px_rgba(176,198,220,0.55)]';

  return (
    <div className="w-full max-w-full min-w-0 bg-transparent flex-grow overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8 pb-28 sm:pb-16 flex-1 flex flex-col min-w-0">
        {/* Page Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-5 pb-3 sm:pb-4 border-b border-black/10">
          <div className="space-y-1 sm:space-y-1.5">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-700 font-headline">
              RESERVASI JADWAL
            </span>
            <h1 className="text-xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              BOOKING LAYANAN
            </h1>
            <p className="font-body text-[11px] sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Pilih tanggal, menu potongan rambut, dan jam giliran Anda. Bebas antre, langsung dilayani di studio.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full bg-[#18212c]/90 border border-white/15 px-2.5 py-1 sm:px-4 sm:py-1.5 text-[10px] sm:text-xs font-semibold tracking-wider text-white shadow-md backdrop-blur-sm">
            <span>Jam Operasional: <strong className="text-white font-bold">{jamBukaTampil} - {jamTutupTampil} WIB</strong></span>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs font-medium">
            {error}
          </div>
        )}

        {/* Main Two-Column Workflow Layout */}
        <form noValidate onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-start">
          {/* LEFT WORKFLOW COLUMN */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4 sm:gap-8">
            {/* 1. PILIH CABANG */}
            {branches.length > 0 && (
              <div className="flex flex-col gap-2.5 sm:gap-3.5">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-[#18212c] border border-white/15 flex items-center justify-center text-[10px] sm:text-xs font-headline font-bold text-white shadow-sm">
                    1
                  </span>
                  <h2 className="font-headline text-xs sm:text-base font-black text-neutral-900 tracking-wide uppercase">
                    PILIH CABANG
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {branches.map((br) => {
                    const isSel = selectedBranchId === br.id;
                    const tipeLabel = br.tipe === 'Pusat' ? 'Pusat' : 'Cabang';
                    return (
                      <button
                        key={br.id}
                        type="button"
                        onClick={() => setSelectedBranchId(br.id)}
                        className={`text-left p-3 sm:p-3.5 rounded-xl border transition-all cursor-pointer ${
                          isSel
                            ? selectedCardClass
                            : 'metallic-glass bg-[#1c2432]/95 border-white/20 text-slate-300 hover:border-slate-300/40 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[9px] font-headline font-black uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-[#9cb4cc]">
                            {tipeLabel}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">{br.kota}</span>
                        </div>
                        <div className="font-headline font-bold text-xs sm:text-sm text-white leading-snug">{br.nama_cabang}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2. PILIH TANGGAL BOOKING */}
            <div className="flex flex-col gap-2.5 sm:gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-[#18212c] border border-white/15 flex items-center justify-center text-[10px] sm:text-xs font-headline font-bold text-white shadow-sm">
                    {branches.length > 0 ? 2 : 1}
                  </span>
                  <h2 className="font-headline text-xs sm:text-base font-black text-neutral-900 tracking-wide uppercase">
                    PILIH TANGGAL BOOKING
                  </h2>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className="font-label text-[10px] sm:text-xs text-slate-600 font-bold uppercase tracking-wider">
                    {weekLabel}
                  </span>
                  <div className="inline-flex rounded-lg bg-[#18212c] border border-white/15 p-0.5 shadow-sm">
                    <button
                      type="button"
                      onClick={() => changeWeek(0)}
                      className={`px-2.5 sm:px-3 py-1 rounded-md text-[9px] sm:text-[10px] font-headline font-black uppercase tracking-wider transition-colors cursor-pointer ${weekOffset === 0 ? 'bg-white text-neutral-900' : 'text-slate-300 hover:text-white'}`}
                    >
                      Minggu Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => changeWeek(1)}
                      className={`px-2.5 sm:px-3 py-1 rounded-md text-[9px] sm:text-[10px] font-headline font-black uppercase tracking-wider transition-colors cursor-pointer ${weekOffset === 1 ? 'bg-white text-neutral-900' : 'text-slate-300 hover:text-white'}`}
                    >
                      Minggu Depan
                    </button>
                  </div>
                </div>
              </div>

              {/* Date Ribbon Picker */}
              <div className="animate-cardFadeIn grid grid-cols-4 gap-2 sm:gap-3 sm:grid-cols-7">
                {dates.map((d) => {
                  const isSelected = selectedDate === d.id;
                  const status = dateStatus[d.id];
                  const isPast = d.id < todayStr;
                  const isClosed = !isPast && Boolean(status && !status.loading && !status.buka);
                  const isNotOpen = !isPast && Boolean(status && !status.loading && status.buka && status.tersedia === 0 && status.total > 0 && status.belumDibuka === status.total);
                  const isFull = !isPast && !isNotOpen && Boolean(status && !status.loading && status.buka && status.tersedia === 0);
                  const isUnavailable = isPast || isClosed || isNotOpen || isFull;
                  const title = isPast
                    ? 'Tanggal sudah lewat'
                    : isClosed
                      ? status?.alasan || 'Studio tutup pada tanggal ini'
                      : isNotOpen
                        ? 'Jadwal untuk tanggal ini belum dibuka'
                        : isFull
                          ? 'Semua slot pada tanggal ini sudah penuh'
                          : undefined;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={isUnavailable}
                      title={title}
                      onClick={() => setSelectedDate(d.id)}
                      className={`group relative flex flex-col items-center justify-center p-2 sm:p-3.5 rounded-lg sm:rounded-2xl transition-all duration-300 ease-out ${isSelected
                        ? selectedCardClass
                        : isPast
                          ? 'bg-[#141a24]/60 border border-white/10 text-slate-500 opacity-45 cursor-not-allowed'
                          : isClosed
                            ? 'bg-[#28151a]/80 border border-[#c97885]/35 text-[#f0c4cb] opacity-80 cursor-not-allowed'
                            : isNotOpen || isFull
                              ? 'bg-[#141a24]/75 border border-white/10 text-slate-400 opacity-60 cursor-not-allowed'
                              : 'metallic-glass shadow-md bg-[#1c2432]/95 border border-white/20 text-slate-300 cursor-pointer hover:-translate-y-1 hover:scale-[1.03] hover:border-slate-300/40 hover:bg-[#1c2635] hover:text-white hover:shadow-[0_12px_24px_rgba(0,0,0,0.35),0_0_16px_rgba(155,183,212,0.2)] active:scale-95'
                        }`}
                    >
                      {d.badge && (
                        <span className="absolute -top-2.5 px-2 sm:px-2.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-label font-bold uppercase tracking-wider bg-[#7791ad] text-[#0f1722] shadow-sm">
                          {d.badge}
                        </span>
                      )}
                      <span className={`font-label text-[9px] sm:text-[11px] font-bold tracking-wider ${isClosed ? 'text-[#e08a98]' : isPast || isNotOpen || isFull ? 'text-slate-500' : 'text-slate-400 group-hover:text-[#9cb4cc]'}`}>{d.day}</span>
                      <span className={`font-headline text-xl sm:text-3xl font-black tabular-nums my-0.5 transition-transform duration-300 ease-out ${isUnavailable && !isSelected ? '' : 'group-hover:scale-105'} ${isClosed ? 'text-[#f0c4cb]' : 'text-white'}`}>
                        {d.date}
                      </span>
                      <span className={`font-label text-[8px] sm:text-[10px] uppercase font-bold ${isClosed ? 'text-[#e08a98]' : isPast || isNotOpen || isFull ? 'text-slate-500' : 'text-slate-400'}`}>{d.month}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. PILIH LAYANAN */}
            <div className="flex flex-col gap-2.5 sm:gap-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-[#18212c] border border-white/15 flex items-center justify-center text-[10px] sm:text-xs font-headline font-bold text-white shadow-sm">
                    {branches.length > 0 ? 3 : 2}
                  </span>
                  <h2 className="font-headline text-xs sm:text-base font-black text-neutral-900 tracking-wide uppercase">
                    PILIH LAYANAN
                  </h2>
                </div>
                <span className="font-label text-[10px] sm:text-xs text-slate-600 font-bold uppercase tracking-wider">HARGA</span>
              </div>

              {loadingTreatments ? (
                <div className="metallic-glass rounded-xl sm:rounded-2xl p-4 text-xs text-slate-300">
                  Memuat layanan dari database...
                </div>
              ) : treatments.length === 0 ? (
                <div className="animate-cardFadeIn metallic-glass rounded-xl sm:rounded-2xl p-4 text-xs text-slate-300">
                  Belum ada layanan aktif di database.
                </div>
              ) : (
                <div className="max-h-[250px] sm:max-h-[350px] overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-4 space-y-3 scroll-py-4 [scrollbar-width:thin] [scrollbar-color:rgba(123,146,173,0.5)_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-black/20 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-500/50 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-400">
                  {treatments.map((t) => {
                    const isSelected = selectedTreatmentId === t.id;
                    const tBlocks = Math.max(
                      1,
                      t.jumlah_blok ?? Math.ceil(t.durasi / slotMeta.menit_per_blok)
                    );
                    return (
                      <div
                        key={t.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedTreatmentId(t.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedTreatmentId(t.id);
                          }
                        }}
                        className={`animate-cardFadeIn group relative flex items-center justify-between p-2.5 sm:px-4 sm:py-3 rounded-lg sm:rounded-xl cursor-pointer transition-all duration-200 ease-out border hover:scale-[1.01] active:scale-[0.99] ${isSelected
                          ? selectedCardClass
                          : 'metallic-glass shadow-md bg-[#1c2432]/95 border border-white/20 text-slate-300 hover:border-slate-300/40 hover:bg-[#1c2635] hover:text-white hover:shadow-[0_8px_20px_rgba(0,0,0,0.35),0_0_12px_rgba(155,183,212,0.18)]'
                          }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                          <div
                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${isSelected ? 'border-[#b8cadc] bg-[#8da3bc] shadow-[0_0_10px_rgba(156,180,204,0.75)]' : 'border-white/30 bg-transparent'
                              }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#0d1219]" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                              <span className={`text-[9px] sm:text-[10px] font-label font-bold uppercase tracking-wider ${isSelected ? 'text-[#b8cadc]' : 'text-slate-400'}`}>
                                {namaKategoriSingkat(kategoriLayanan(t.nama_treatment))}
                              </span>
                              <span className="text-slate-500 text-[10px] sm:text-xs">•</span>
                              <span className={`text-[9px] sm:text-[10px] font-label font-bold uppercase tracking-wider ${isSelected ? 'text-[#cbd9e6]' : 'text-[#9cb4cc]'}`}>
                                {t.durasi} MENIT
                              </span>
                              {tBlocks > 1 && (
                                <>
                                  <span className="text-slate-500 text-[10px] sm:text-xs">•</span>
                                  <span className="text-[9px] sm:text-[10px] font-label font-bold text-slate-300 uppercase tracking-wider">
                                    {tBlocks} BLOK
                                  </span>
                                </>
                              )}
                              {isSelected && (
                                <span className={`px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-label font-bold uppercase tracking-wider ${selectedPillClass}`}>
                                  DIPILIH
                                </span>
                              )}
                            </div>
                            <h3 className="font-headline font-bold text-xs sm:text-sm text-white group-hover:text-slate-100 transition-colors leading-snug truncate sm:whitespace-normal">
                              {t.nama_treatment}
                            </h3>
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-2 sm:pl-3">
                          <span className={`font-headline font-black text-xs sm:text-base tabular-nums block transition-transform duration-200 ease-out group-hover:scale-105 ${isSelected ? 'text-[#cbd9e6] drop-shadow-[0_0_8px_rgba(156,180,204,0.4)]' : 'text-[#9cb4cc] group-hover:text-[#b8cadc]'}`}>
                            Rp {Number(t.harga).toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. PILIH KAPSTER */}
            <div className="flex flex-col gap-2.5 sm:gap-3.5">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-[#18212c] border border-white/15 flex items-center justify-center text-[10px] sm:text-xs font-headline font-bold text-white shadow-sm">
                  {branches.length > 0 ? 4 : 3}
                </span>
                <h2 className="font-headline text-xs sm:text-base font-black text-neutral-900 tracking-wide uppercase">
                  PILIH KAPSTER / BARBER
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedBarberId('')}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    selectedBarberId === ''
                      ? selectedCardClass
                      : 'metallic-glass bg-[#1c2432]/95 border-white/20 text-slate-300 hover:border-slate-300/40 hover:text-white'
                  }`}
                >
                  <div className="font-headline font-bold text-xs text-white">Siapa Saja (Tersedia)</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Dipilihkan otomatis oleh studio</div>
                </button>
                {barbers.map((bar) => {
                  const isSel = selectedBarberId === bar.id;
                  return (
                    <button
                      key={bar.id}
                      type="button"
                      onClick={() => setSelectedBarberId(bar.id)}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isSel
                          ? selectedCardClass
                          : 'metallic-glass bg-[#1c2432]/95 border-white/20 text-slate-300 hover:border-slate-300/40 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-headline font-bold text-xs text-white truncate">{bar.nama_kapster}</span>
                        {bar.avg_rating && (
                          <span className="text-[10px] font-bold text-amber-300 shrink-0">★ {bar.avg_rating}</span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#9cb4cc] truncate mt-0.5">{bar.spesialisasi}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. PILIH BLOK WAKTU */}
            <div className="flex flex-col gap-2.5 sm:gap-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-[#18212c] border border-white/15 flex items-center justify-center text-[10px] sm:text-xs font-headline font-bold text-white shadow-sm">
                    {branches.length > 0 ? 5 : 4}
                  </span>
                  <h2 className="font-headline text-xs sm:text-base font-black text-neutral-900 tracking-wide uppercase">
                    PILIH BLOK WAKTU PELAYANAN
                  </h2>
                  {neededBlocks > 1 && (
                    <span className="rounded-full bg-[#18212c]/90 border border-white/15 px-2.5 py-0.5 text-[10px] font-headline font-bold text-[#9cb4cc] uppercase tracking-wider">
                      Pilih {neededBlocks} Blok Berurutan
                    </span>
                  )}
                </div>
              </div>

              {loadingSlots ? (
                <div className="metallic-glass rounded-xl sm:rounded-2xl p-4 text-xs text-slate-300">
                  Memuat ketersediaan slot...
                </div>
              ) : !slotMeta.buka ? (
                <div className="animate-cardFadeIn p-4 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                  {slotMeta.alasan_tutup || 'Studio tutup pada tanggal ini.'}
                </div>
              ) : slots.length === 0 ? (
                <div className="animate-cardFadeIn metallic-glass rounded-xl sm:rounded-2xl p-4 text-xs text-slate-300">
                  Tidak ada slot waktu tersedia untuk tanggal ini.
                </div>
              ) : (
                <div className="animate-cardFadeIn grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                  {slots.map((s, idx) => {
                    const available = s.status === 'tersedia';
                    const canStartHere = canStartAtIndex(idx);
                    const isInSelectedRange =
                      selectedBlok !== null &&
                      s.blok >= selectedBlok &&
                      s.blok < selectedBlok + neededBlocks;
                    const isInHoverRange =
                      !isInSelectedRange &&
                      hoveredBlok !== null &&
                      s.blok >= hoveredBlok &&
                      s.blok < hoveredBlok + neededBlocks;

                    const orderInSelected = isInSelectedRange && selectedBlok !== null ? s.blok - selectedBlok + 1 : 0;
                    const orderInHover = isInHoverRange && hoveredBlok !== null ? s.blok - hoveredBlok + 1 : 0;

                    const cardClass = isInSelectedRange
                      ? `${selectedCardClass} cursor-pointer`
                      : isInHoverRange
                        ? 'bg-[#1a2434] border-2 border-[#7b92ad]/70 text-white -translate-y-1 scale-[1.03] shadow-[0_12px_24px_rgba(0,0,0,0.35),0_0_16px_rgba(155,183,212,0.22)] cursor-pointer'
                        : !available
                          ? 'bg-[#221519]/90 border-[#c97885]/35 opacity-75 shadow-md cursor-not-allowed'
                          : !canStartHere
                            ? 'bg-[#141a24]/75 border-white/10 opacity-60 shadow-md cursor-not-allowed'
                            : 'metallic-glass shadow-md bg-[#1c2432]/95 border border-white/20 hover:border-slate-300/40 hover:bg-[#1a2332] text-white cursor-pointer hover:-translate-y-1 hover:scale-[1.03] active:scale-95 hover:shadow-[0_12px_24px_rgba(0,0,0,0.35),0_0_16px_rgba(155,183,212,0.2)]';

                    const badgeText = isInSelectedRange
                      ? neededBlocks > 1
                        ? `TERPILIH (${orderInSelected}/${neededBlocks})`
                        : 'TERPILIH'
                      : isInHoverRange && neededBlocks > 1
                        ? `BLOK ${orderInHover}/${neededBlocks}`
                        : available && !canStartHere
                          ? 'TIDAK CUKUP'
                          : slotLabel(s);

                    const hintText = isInSelectedRange
                      ? neededBlocks > 1
                        ? `Blok ke-${orderInSelected} dari ${neededBlocks}`
                        : 'Slot dipilih'
                      : available && !canStartHere
                        ? idx + neededBlocks > slots.length
                          ? 'Melewati jam tutup'
                          : `Butuh ${neededBlocks} blok berurutan`
                        : slotHint(s);

                    return (
                      <button
                        key={s.blok}
                        type="button"
                        disabled={!canStartHere}
                        onMouseEnter={() => {
                          if (canStartHere) setHoveredBlok(s.blok);
                        }}
                        onMouseLeave={() => {
                          if (hoveredBlok === s.blok) setHoveredBlok(null);
                        }}
                        onClick={() => {
                          if (canStartHere) setSelectedBlok(s.blok);
                        }}
                        className={`group relative flex flex-col p-2 sm:p-3.5 rounded-lg sm:rounded-2xl text-left transition-all duration-300 ease-out backdrop-blur-md border ${cardClass}`}
                      >
                        <div className="flex items-center justify-between mb-1 sm:mb-1.5">
                          <span
                            className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${isInSelectedRange
                              ? 'bg-[#9cb4cc] shadow-[0_0_8px_rgba(156,180,204,0.85)] animate-ping'
                              : isInHoverRange
                                ? 'bg-[#9cb4cc]'
                                : !available
                                  ? 'bg-[#e08a98]'
                                  : !canStartHere
                                    ? 'bg-slate-500'
                                    : 'bg-emerald-400'
                              }`}
                          />
                          <span
                            className={`text-[8px] sm:text-[9px] font-label font-bold uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full ${isInSelectedRange
                              ? selectedPillClass
                              : !available
                                ? 'bg-[#28151a] text-[#f0c4cb] border border-[#c97885]/40'
                                : !canStartHere
                                  ? 'bg-slate-800/80 text-slate-400 border border-white/10'
                                  : 'bg-[#50667f]/30 text-[#9cb4cc] border border-[#728aa6]/40'
                              }`}
                          >
                            {badgeText}
                          </span>
                        </div>
                        <span className="font-headline font-black text-[11px] sm:text-sm text-white tabular-nums my-0.5 transition-transform duration-300 ease-out group-hover:scale-105">
                          {s.jam_mulai} - {s.jam_selesai}
                        </span>
                        <span className="font-label text-[8px] sm:text-[10px] text-slate-300 truncate font-semibold">
                          {hintText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: STICKY BOOKING SUMMARY PANEL */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
            <div className="animate-cardFadeIn metallic-glass relative overflow-hidden rounded-xl sm:rounded-2xl bg-[#1c2432]/95 p-3.5 sm:p-6 lg:p-7 text-white shadow-2xl border border-white/20 backdrop-blur-xl transition-all duration-300 ease-out hover:scale-[1.01] hover:-translate-y-1 hover:border-slate-300/40 hover:shadow-[0_24px_50px_rgba(0,0,0,0.45),0_0_24px_rgba(155,183,212,0.2)]">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#7b92ad] to-transparent" />

              <div className="flex items-center justify-between pb-4 border-b border-white/15">
                <div>
                  <h2 className="font-headline font-black text-lg text-white tracking-wide uppercase">Ringkasan Booking</h2>
                  <p className="font-body text-xs text-slate-300">Konfirmasi detail kunjungan Anda</p>
                </div>
              </div>

              {/* Specs List */}
              <div className="py-4 space-y-3.5 border-b border-white/10 text-xs">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 uppercase font-label text-[10px] tracking-wider font-bold">
                    Nama Pelanggan
                  </span>
                  <span className="font-headline font-bold text-white text-sm text-right truncate">{userName}</span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 uppercase font-label text-[10px] tracking-wider font-bold">
                    Cabang
                  </span>
                  <span className="font-headline font-semibold text-white text-right truncate max-w-[190px]">
                    {branches.find((b) => b.id === selectedBranchId)?.nama_cabang || 'Pusat'}
                  </span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 uppercase font-label text-[10px] tracking-wider font-bold">
                    Kapster
                  </span>
                  <span className="font-headline font-semibold text-[#9cb4cc] text-right truncate max-w-[190px]">
                    {barbers.find((b) => b.id === selectedBarberId)?.nama_kapster || 'Siapa Saja (Acak)'}
                  </span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 uppercase font-label text-[10px] tracking-wider font-bold">
                    Tanggal
                  </span>
                  <span className="font-headline font-semibold text-white text-right">
                    {selectedDateObj.day}, {selectedDateObj.date} {selectedDateObj.month} {selectedDateObj.year}
                  </span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 uppercase font-label text-[10px] tracking-wider font-bold">
                    Sesi Slot Waktu
                  </span>
                  <span className="font-headline font-black text-[#9cb4cc] tabular-nums text-right">
                    {selectedSlot && selectedEndSlot
                      ? `${selectedSlot.jam_mulai} - ${selectedEndSlot.jam_selesai} WIB${neededBlocks > 1 ? ` (${neededBlocks} Blok)` : ''}`
                      : 'Pilih Slot'}
                  </span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 uppercase font-label text-[10px] tracking-wider font-bold">
                    Layanan
                  </span>
                  <span className="font-headline font-semibold text-white text-right max-w-[180px] truncate">
                    {selectedTreatment?.nama_treatment || '-'}
                  </span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 uppercase font-label text-[10px] tracking-wider font-bold">
                    Durasi
                  </span>
                  <span className="font-headline text-white font-medium">
                    {selectedTreatment
                      ? `${selectedTreatment.durasi} Menit${neededBlocks > 1 ? ` (${neededBlocks} Blok)` : ''}`
                      : '-'}
                  </span>
                </div>
              </div>

              {/* Price Calculation */}
              <div className="pt-4 pb-6 space-y-2">
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-headline font-bold text-xs uppercase tracking-wider text-slate-300">
                    TOTAL PEMBAYARAN
                  </span>
                  <span className="font-headline font-black text-2xl text-[#9cb4cc] tabular-nums">
                    {selectedTreatment ? `Rp ${Number(selectedTreatment.harga).toLocaleString('id-ID')}` : '-'}
                  </span>
                </div>
                <p className="font-body text-[10px] text-slate-400 italic pt-1">
                  * Pembayaran langsung di kasir studio via Cash atau QRIS.
                </p>
              </div>

              {/* CTA Submit Button */}
              <button
                type="submit"
                disabled={submitting || !selectedBlok || !selectedTreatmentId}
                className="w-full py-3.5 px-4 rounded-xl font-headline font-black text-xs uppercase tracking-wider text-neutral-900 bg-white hover:bg-slate-100 hover:shadow-[0_8px_25px_rgba(255,255,255,0.35)] hover:scale-[1.03] active:scale-[0.98] transition-all duration-300 ease-out shadow-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:hover:scale-100"
              >
                {submitting ? (
                  'Memproses Reservasi...'
                ) : (
                  <>
                    <span>Konfirmasi Tiket Booking</span>
                    <span className="material-symbols-outlined text-sm font-bold">arrow_forward</span>
                  </>
                )}
              </button>
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
}
