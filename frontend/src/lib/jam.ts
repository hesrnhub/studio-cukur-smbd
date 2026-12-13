import { studio } from '../data/studio';

function keMenit(jam: string): number {
    const [j, m] = jam.split('.').map(Number);
    return j * 60 + m;
}

// true kalau sekarang hari buka dan jamnya di antara jam buka dan tutup
export function cekBuka(sekarang: Date = new Date()): boolean {
    const menitIni = sekarang.getHours() * 60 + sekarang.getMinutes();
    return (
        studio.hariBukaIndex.includes(sekarang.getDay()) &&
        menitIni >= keMenit(studio.jamBuka) &&
        menitIni < keMenit(studio.jamTutup)
    );
}

// Tanggal hari ini dalam format YYYY-MM-DD (mengikuti zona waktu WIB / Asia/Jakarta)
export function tanggalHariIni(sekarang: Date = new Date()): string {
    const wib = new Date(sekarang.getTime() + (sekarang.getTimezoneOffset() + 420) * 60000);
    const yyyy = wib.getFullYear();
    const mm = String(wib.getMonth() + 1).padStart(2, '0');
    const dd = String(wib.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

export interface QueueDateOption {
    id: string;
    day: string;
    shortDay: string;
    date: string;
    month: string;
    year: string;
    badge?: string;
}

export function getNext7DaysWIB(sekarang: Date = new Date()): QueueDateOption[] {
    const days = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];
    const shortDays = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
    const wibBase = new Date(sekarang.getTime() + (sekarang.getTimezoneOffset() + 420) * 60000);
    const list: QueueDateOption[] = [];

    for (let i = 0; i < 7; i++) {
        const d = new Date(wibBase.getTime() + i * 86400000);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        list.push({
            id: `${yyyy}-${mm}-${dd}`,
            day: days[d.getDay()],
            shortDay: shortDays[d.getDay()],
            date: dd,
            month: months[d.getMonth()],
            year: String(yyyy),
            badge: i === 0 ? 'HARI INI' : i === 1 ? 'BESOK' : undefined,
        });
    }
    return list;
}

export interface EmptyQueueCopy {
    isOpenDate: boolean;
    title: string;
    description: string;
}

export function getEmptyQueueCopy({
    buka,
    alasanTutup,
    isToday = true,
    selectedDate,
    tanggalLabel,
    audience = 'customer',
}: {
    buka?: boolean | null;
    alasanTutup?: string | null;
    isToday?: boolean;
    selectedDate?: string;
    tanggalLabel?: string;
    audience?: 'customer' | 'admin';
}): EmptyQueueCopy {
    const trimmedReason = (alasanTutup || '').trim();
    const isOutOfHoursOnly = trimmedReason.toLowerCase().includes('di luar jam operasional');

    let isOpenDate: boolean;
    if (typeof buka === 'boolean') {
        isOpenDate = buka || isOutOfHoursOnly;
    } else if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
        const parsed = new Date(`${selectedDate}T00:00:00Z`);
        isOpenDate = studio.hariBukaIndex.includes(parsed.getUTCDay());
    } else {
        const now = new Date();
        const wib = new Date(now.getTime() + (now.getTimezoneOffset() + 420) * 60000);
        isOpenDate = studio.hariBukaIndex.includes(wib.getDay());
    }

    if (!isOpenDate) {
        const isNonOperational =
            !trimmedReason || trimmedReason.toLowerCase().includes('bukan hari operasional');
        const dateText = tanggalLabel || 'tanggal ini';

        return {
            isOpenDate: false,
            title: isToday ? 'Studio Tutup' : 'Studio Tutup',
            description: isNonOperational
                ? `${isToday ? 'Hari ini studio tutup' : `Studio tutup pada ${dateText}`} (bukan hari operasional), tidak ada antrean. Studio buka ${studio.hariBuka} pukul ${studio.jamBuka} - ${studio.jamTutup} WIB.`
                : `${isToday ? 'Hari ini studio tutup' : `Studio tutup pada ${dateText}`} (${trimmedReason}), tidak ada antrean.`,
        };
    }

    const dateText = tanggalLabel || 'tanggal ini';
    return {
        isOpenDate: true,
        title: isToday ? 'Belum Ada Antrean Hari Ini' : 'Belum Ada Antrean',
        description:
            audience === 'admin'
                ? isToday
                    ? 'Belum ada customer yang mengantre hari ini.'
                    : `Belum ada customer yang mengantre untuk ${dateText}.`
                : isToday
                    ? 'Belum ada customer yang mengantre hari ini. Silakan booking antrean atau langsung datang ke studio.'
                    : `Belum ada customer yang mengantre untuk ${dateText}.`,
    };
}

