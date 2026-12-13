export interface StudioConfig {
    nama: string;
    owner: string;
    tagline: string;
    kota: string;
    hariBuka: string;
    hariBukaIndex: number[];
    jamBuka: string;
    jamTutup: string;
    pembayaran: string;
    whatsapp: string;
    whatsappDisplay: string;
    alamat: string;
    mapsUrl: string;
    foto: string;
}

export const studio: StudioConfig = {
    nama: 'STUDIO CUKUR',
    owner: 'Mas Fahmi',
    tagline: 'HAIRSTUDIO & TREATMENT',
    kota: 'BOYOLALI',
    hariBuka: 'Rabu - Sabtu',
    hariBukaIndex: [3, 4, 5, 6], // 0 = Minggu ... 6 = Sabtu
    jamBuka: '08.00',
    jamTutup: '12.30',
    pembayaran: 'Tunai & QRIS (Di Kasir Studio)',
    whatsapp: '6281548340065', // Kontak WhatsApp Mas Fahmi 
    whatsappDisplay: '+62 815-4834-0065',
    alamat: 'Griya Pasific Indah E16, Randusari, Teras, Boyolali, Jawa Tengah',
    mapsUrl: 'https://maps.app.goo.gl/W8CFToP85ADJSMQA8',
    foto: '/foto-studio.jpg',
};
