import { useState, useEffect } from 'react'
import api from '../services/api'
import Section from '../components/Section'
import Reveal from '../components/Reveal'
import LayananCard from '../components/LayananCard'
import { kategoriLayanan, URUTAN_KATEGORI } from '../lib/kategori'

export default function PricelistSection() {
    const [categories, setCategories] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        api.get('/treatments')
            .then((res) => {
                const items = Array.isArray(res.data?.data) ? res.data.data : []
                if (items.length === 0) {
                    setCategories([])
                    return
                }

                const grouped: Record<string, any[]> = {}
                items.forEach((item: any) => {
                    const cat = kategoriLayanan(item.nama_treatment)
                    if (!grouped[cat]) grouped[cat] = []
                    grouped[cat].push({
                        nama: item.nama_treatment,
                        harga: item.harga >= 1000 ? `${Math.round(item.harga / 1000)}K` : `Rp ${item.harga}`,
                        durasi: `${item.durasi} menit`,
                        deskripsi: item.deskripsi,
                    })
                })

                const result = URUTAN_KATEGORI
                    .filter((catName) => grouped[catName]?.length > 0)
                    .map((catName) => ({
                        nama: catName,
                        layanan: grouped[catName],
                    }))
                setCategories(result)
            })
            .catch(() => setCategories([]))
            .finally(() => setLoading(false))
    }, [])

    return (
        <Section id="layanan">
            <div className="space-y-4 sm:space-y-6">
                <Reveal>
                    <div>
                        <span className="block text-[11px] sm:text-xs lg:text-sm font-bold uppercase tracking-widest text-slate-600">
                            SERVICES &amp; MENU
                        </span>
                        <h2 className="mt-1 text-2xl sm:text-4xl lg:text-[42px] font-black uppercase tracking-tight text-neutral-900">
                            LAYANAN
                        </h2>
                        <p className="mt-1 text-xs font-medium text-slate-700 sm:text-sm lg:text-[15px]">
                            Pembayaran cash/QRIS langsung di studio
                        </p>
                    </div>
                </Reveal>

                {loading ? (
                    <div className="metallic-glass rounded-xl sm:rounded-2xl p-8 text-center text-slate-300 text-sm">
                        Memuat daftar layanan dari database...
                    </div>
                ) : categories.length === 0 ? (
                    <div className="metallic-glass rounded-xl sm:rounded-2xl p-8 text-center text-slate-300 text-sm">
                        Belum ada layanan tersedia di database.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
                        {categories.map((k, i) => {
                            const isScrollable = k.layanan.length > 2; // Khusus PERM SERVICE (5 layanan)

                            return (
                                <Reveal key={k.nama} delay={i * 100} className="h-full">
                                    <div className="metallic-glass flex h-full flex-col justify-between space-y-4 sm:space-y-6 rounded-xl sm:rounded-2xl p-4 sm:p-6">
                                        <div className="space-y-3 sm:space-y-4 flex-grow">
                                            <div className="flex items-center justify-between border-b border-white/10 pb-1">
                                                <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">■ {k.nama}</h3>
                                                <span className="rounded-md bg-black/45 border border-white/15 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-100 shadow-xs">
                                                    {k.layanan.length} LAYANAN
                                                </span>
                                            </div>

                                            <div
                                                className={`space-y-2 sm:space-y-2.5 ${isScrollable
                                                        ? 'max-h-[300px] sm:max-h-[365px] overflow-y-auto -mx-2 px-2 py-2 sm:-mx-2.5 sm:px-2.5 sm:py-2.5 sm:pr-3 scroll-py-2.5 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.25)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-black/20 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/25 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-white/45'
                                                        : ''
                                                    }`}
                                            >
                                                {k.layanan.map((l) => (
                                                    <LayananCard key={l.nama} {...l} compact={isScrollable} />
                                                ))}
                                            </div>
                                        </div>
                                        {k.catatan && (
                                            <p className="flex items-center gap-2 border-t border-white/10 pt-2 text-[11px] sm:text-xs font-medium text-slate-300">
                                                <span className="font-bold text-blue-400">✓</span> {k.catatan}
                                            </p>
                                        )}
                                    </div>
                                </Reveal>
                            );
                        })}
                    </div>
                )}
            </div>
        </Section>
    )
}
