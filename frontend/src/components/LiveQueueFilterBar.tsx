import { useState, useEffect } from 'react';
import type { QueueDateOption } from '../lib/jam';

export function filterQueueRows<
  T extends { nomor?: string; nama?: string; treatment?: string; status?: string; no_whatsapp?: string }
>(rows: T[], searchQuery: string, statusFilter: string): T[] {
  const q = searchQuery.trim().toLowerCase();
  const st = statusFilter.toLowerCase();
  return rows.filter((item) => {
    if (st !== 'semua' && String(item.status || '').toLowerCase() !== st) {
      return false;
    }
    if (!q) return true;
    const haystack = [item.nomor, item.nama, item.treatment, item.no_whatsapp]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

const STATUS_OPTIONS = [
  { id: 'semua', label: 'Semua' },
  { id: 'menunggu', label: 'Menunggu' },
  { id: 'dilayani', label: 'Dilayani' },
  { id: 'selesai', label: 'Selesai' },
];

interface LiveQueueFilterBarProps {
  title: string;
  countLabel: string;
  days: QueueDateOption[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  allowAnyDate?: boolean;
}

export default function LiveQueueFilterBar({
  title,
  countLabel,
  days,
  selectedDate,
  onSelectDate,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  allowAnyDate = false,
}: LiveQueueFilterBarProps) {
  const minDate = allowAnyDate ? '' : days[0]?.id || '';
  const maxDate = allowAnyDate ? '' : days[days.length - 1]?.id || '';
  const todayId = days[0]?.id || '';
  const tomorrowId = days[1]?.id || '';
  const [dateInput, setDateInput] = useState(selectedDate);

  useEffect(() => {
    setDateInput(selectedDate);
  }, [selectedDate]);

  const commitDateInput = (raw: string) => {
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      setDateInput(selectedDate);
      return;
    }
    if (minDate && raw < minDate) {
      setDateInput(minDate);
      onSelectDate(minDate);
      return;
    }
    if (maxDate && raw > maxDate) {
      setDateInput(maxDate);
      onSelectDate(maxDate);
      return;
    }
    setDateInput(raw);
    onSelectDate(raw);
  };

  return (
    <div className="border-b border-white/10">
      {/* Baris Judul + Pilihan Tanggal (Hari Ini, Besok, Date Input) */}
      <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-headline font-bold text-sm text-white uppercase tracking-wider truncate">
            {title}
          </h2>
          <span className="text-xs text-slate-400 shrink-0">{countLabel}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {todayId && (
            <button
              type="button"
              onClick={() => onSelectDate(todayId)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-headline font-bold uppercase tracking-wider transition-all cursor-pointer border active:scale-95 ${
                selectedDate === todayId
                  ? 'bg-white text-neutral-900 border-white shadow-sm'
                  : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/10 hover:text-white hover:-translate-y-0.5'
              }`}
            >
              Hari Ini
            </button>
          )}
          {tomorrowId && (
            <button
              type="button"
              onClick={() => onSelectDate(tomorrowId)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-headline font-bold uppercase tracking-wider transition-all cursor-pointer border active:scale-95 ${
                selectedDate === tomorrowId
                  ? 'bg-white text-neutral-900 border-white shadow-sm'
                  : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/10 hover:text-white hover:-translate-y-0.5'
              }`}
            >
              Besok
            </button>
          )}
          <input
            type="date"
            aria-label="Pilih tanggal live antrean"
            value={dateInput}
            min={minDate || undefined}
            max={maxDate || undefined}
            onChange={(e) => {
              const val = e.target.value;
              setDateInput(val);
              if (
                val &&
                /^\d{4}-\d{2}-\d{2}$/.test(val) &&
                (!minDate || val >= minDate) &&
                (!maxDate || val <= maxDate)
              ) {
                onSelectDate(val);
              }
            }}
            onBlur={(e) => commitDateInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDateInput((e.currentTarget as HTMLInputElement).value);
              }
            }}
            className="h-8 px-2.5 rounded-lg bg-[#141b25] border border-white/15 text-[11px] font-semibold text-white [color-scheme:dark] cursor-pointer focus:outline-none focus:border-[#9cb4cc]"
          />
        </div>
      </div>

      {/* Baris Search Bar & Filter Status */}
      <div className="px-5 py-3 bg-[#141b25]/55 border-t border-white/10 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <span className="material-symbols-outlined text-[18px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nomor antrean, nama pelanggan, atau layanan..."
            className="w-full h-9 pl-9 pr-9 rounded-xl bg-[#101620] border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#9cb4cc]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_OPTIONS.map((opt) => {
            const active = statusFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onStatusFilterChange(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-headline font-bold uppercase tracking-wider transition-all cursor-pointer border active:scale-95 ${
                  active
                    ? 'bg-[#7b92ad]/30 text-white border-[#a4b8ce] shadow-[0_0_10px_rgba(156,180,204,0.35)]'
                    : 'bg-[#101620] text-slate-300 border-white/10 hover:border-white/25 hover:text-white hover:-translate-y-0.5'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
