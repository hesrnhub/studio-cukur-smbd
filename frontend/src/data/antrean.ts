export interface AntreanItem {
    token: string;
    nama: string;
    layanan: string;
    status: 'dilayani' | 'menunggu' | 'selesai' | string;
}

export const antrean: AntreanItem[] = [
    { token: 'A-012', nama: 'Dimas P.', layanan: 'Haircut (Hairwash, Styling)', status: 'dilayani' },
    { token: 'A-013', nama: 'Reza W.', layanan: 'Haircut Only (Blow and Dry, Styling)', status: 'menunggu' },
    { token: 'A-014', nama: 'Agung S.', layanan: 'Smooth Keratin', status: 'menunggu' },
    { token: 'A-015', nama: 'Fajar N.', layanan: 'Haircut (Hairwash, Styling)', status: 'menunggu' },
];
