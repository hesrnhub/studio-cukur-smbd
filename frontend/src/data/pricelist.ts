export interface LayananItem {
    nama: string;
    harga: string;
    durasi: string;
    deskripsi: string;
}

export interface KategoriItem {
    nama: string;
    layanan: LayananItem[];
    catatan?: string;
}

export const kategori: KategoriItem[] = [
    {
        nama: 'HAIRCUT',
        layanan: [
            { nama: 'HAIRCUT (HAIRWASH, STYLING)', harga: '45K', durasi: '35 menit', deskripsi: 'Potong presisi lengkap dengan cuci rambut dan penataan akhir.' },
            { nama: 'HAIRCUT ONLY (BLOW AND DRY, STYLING)', harga: '35K', durasi: '25 menit', deskripsi: 'Potong rambut presisi, blow and dry, dan styling cepat.' },
        ],
    },
    {
        nama: 'KERATIN SERVICE',
        layanan: [
            { nama: 'SMOOTH KERATIN', harga: '255K', durasi: '3 jam', deskripsi: 'Nutrisi keratin rambut lebih halus, berkilau, dan sehat alami.' },
            { nama: 'LONG HAIR', harga: '450K', durasi: '3 jam', deskripsi: 'Formulasi keratin khusus rambut panjang untuk kelembutan ekstra.' },
        ],
    },
    {
        nama: 'PERM SERVICE',
        layanan: [
            { nama: 'MESSY PERM TOP', harga: '200K', durasi: '2,5 jam', deskripsi: 'Tekstur ikal natural pada bagian atas rambut.' },
            { nama: 'PERMING FULL', harga: '300K', durasi: '2,5 - 3 jam', deskripsi: 'Pengeritingan menyeluruh dengan gaya modern.' },
            { nama: 'DESIGN PERM', harga: '250K', durasi: '2,5 - 3 jam', deskripsi: 'Ikal dengan pola yang disesuaikan bentuk wajah dan gaya pilihanmu.' },
            { nama: 'ROOTLIFT', harga: '100K', durasi: '30 menit', deskripsi: 'Perm khusus di akar rambut untuk mengangkat dan menambah volume.' },
            { nama: 'DOWN PERM', harga: '75K', durasi: '30 menit', deskripsi: 'Perm untuk merapikan rambut yang mengembang di sisi agar menempel rapi.' },
        ],
    },
];
