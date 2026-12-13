import Section from '../components/Section'
import Reveal from '../components/Reveal'
import { ClockIcon, CardIcon, WhatsAppIcon, StorePinIcon } from '../components/Icons'
import { studio } from '../data/studio'

export default function AboutSection() {
    return (
        <Section id="info">
            <Reveal className="max-w-3xl space-y-3 sm:space-y-3.5">
                <span className="block text-[11px] sm:text-xs font-bold uppercase tracking-widest text-slate-600">MORE OF</span>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-neutral-900">
                    {studio.nama}
                </h2>
                <p className="max-w-2xl text-xs sm:text-sm lg:text-[15px] leading-relaxed text-slate-700">
                    Hadir dengan layanan hairstudio private dan jaringan cabang terintegrasi. Kami mengutamakan kenyamanan serta ketepatan jadwal pelanggan.
                </p>

                <div className="space-y-2 sm:space-y-2.5 pt-1 text-xs sm:text-sm lg:text-[15px] font-medium text-slate-800">
                    <div className="flex items-center gap-2.5">
                        <ClockIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 lg:h-5 lg:w-5 shrink-0 text-slate-700" />
                        <span>Buka {studio.hariBuka}: {studio.jamBuka} - {studio.jamTutup} WIB</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <CardIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 lg:h-5 lg:w-5 shrink-0 text-slate-700" />
                        <span>Metode Pembayaran: {studio.pembayaran}</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                        <StorePinIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 lg:h-5 lg:w-5 shrink-0 text-slate-700 mt-0.5" />
                        <span>Alamat Pusat: {studio.alamat}</span>
                    </div>
                    <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-3">
                        <a
                            href={`https://wa.me/${studio.whatsapp}?text=Halo%20Mas%20Fahmi%20Studio%20Cukur,%20saya%20ingin%20tanya%20jadwal%20dan%20layanan`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl bg-[#0b7a4b] hover:bg-[#0c8a55] px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-white shadow-lg hover:shadow-[0_8px_25px_rgba(11,122,75,0.4)] transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                        >
                            <WhatsAppIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" />
                            <span>+62 815-4834-0065 (Fahmi)</span>
                        </a>
                    </div>
                </div>
            </Reveal>
        </Section>
    )
}
