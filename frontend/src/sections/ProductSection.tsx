import { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import Section from '../components/Section';
import Reveal from '../components/Reveal';
import { resolveProductImage } from '../lib/produkImage';

type ProductCategory = 'styling' | 'care' | 'tools';

interface ProductDto {
  id: string;
  nama_barang: string;
  kategori: ProductCategory;
  deskripsi_barang: string;
  harga_jual: number;
  stok: number;
  satuan: string;
  image_url?: string;
}

const CATEGORY_LABEL_MAP: Record<ProductCategory, string> = {
  styling: 'STYLING HAIRCUT',
  care: 'HAIR CARE',
  tools: 'TOOLS',
};

export default function ProductSection({ onOrderClick }: { onOrderClick?: () => void }) {
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setError('');
    api
      .get<{ data: ProductDto[] }>('/products')
      .then((res) => {
        if (!active) return;
        setProducts(Array.isArray(res.data?.data) ? res.data.data : []);
      })
      .catch((err: any) => {
        if (!active) return;
        setProducts([]);
        setError(err?.response?.data?.message || 'Gagal memuat daftar produk dari server.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const scrollTrack = (direction: -1 | 1) => {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({
      left: direction * 360,
      behavior: 'smooth',
    });
  };

  return (
    <Section id="produk">
      <div className="space-y-4 sm:space-y-6">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="block text-[11px] sm:text-xs lg:text-sm font-bold uppercase tracking-widest text-slate-600">
                OFFICIAL PRODUK
              </span>
              <h2 className="mt-1 text-2xl sm:text-4xl lg:text-[42px] font-black uppercase tracking-tight text-neutral-900">
                PRODUK
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-700 sm:text-sm lg:text-[15px]">
                Geser ke samping untuk melihat seluruh produk resmi Studio Cukur. Pembayaran cash/QRIS langsung di studio.
              </p>
            </div>

            {products.length > 0 && (
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => scrollTrack(-1)}
                  className="w-9 h-9 rounded-full bg-[#18212c]/90 border border-white/15 text-slate-200 hover:text-white hover:bg-[#18212c] shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
                  aria-label="Geser produk ke kiri"
                >
                  <span className="material-symbols-outlined text-[20px]">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrack(1)}
                  className="w-9 h-9 rounded-full bg-[#18212c]/90 border border-white/15 text-slate-200 hover:text-white hover:bg-[#18212c] shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
                  aria-label="Geser produk ke kanan"
                >
                  <span className="material-symbols-outlined text-[20px]">chevron_right</span>
                </button>
              </div>
            )}
          </div>
        </Reveal>

        {loading ? (
          <div className="metallic-glass rounded-xl sm:rounded-2xl p-8 text-center text-slate-300 text-sm">
            Memuat daftar produk dari database...
          </div>
        ) : error ? (
          <div className="rounded-xl sm:rounded-2xl p-6 text-center bg-rose-950/80 border border-rose-500/40 text-rose-200 text-sm">
            {error}
          </div>
        ) : products.length === 0 ? (
          <div className="metallic-glass rounded-xl sm:rounded-2xl p-8 text-center text-slate-300 text-sm">
            Belum ada produk tersedia di database.
          </div>
        ) : (
          <Reveal>
            <div
              ref={trackRef}
              className="flex flex-nowrap gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4 pt-1 [scrollbar-width:thin] [scrollbar-color:rgba(24,33,44,0.45)_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-black/10 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#18212c]/50 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-[#18212c]/75"
            >
              {products.map((p) => {
                const category: ProductCategory =
                  p.kategori === 'care' || p.kategori === 'tools' ? p.kategori : 'styling';
                const imgSrc = resolveProductImage(p.nama_barang, p.image_url);
                const available = Number(p.stok ?? 0) > 0;

                return (
                  <article
                    key={p.id}
                    className="metallic-glass group relative flex flex-col justify-between w-[275px] sm:w-[320px] lg:w-[365px] shrink-0 snap-start rounded-xl sm:rounded-2xl p-4 sm:p-6 bg-[#1c2432]/95 border border-white/20 shadow-2xl transition-all duration-300 ease-out hover:-translate-y-1 hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_18px_36px_rgba(0,0,0,0.4),0_0_16px_rgba(155,183,212,0.16)]"
                  >
                    <div className="space-y-3 sm:space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 sm:px-2.5 py-0.5 text-[9px] sm:text-[10px] font-label font-bold uppercase tracking-wider rounded-md bg-[#50667f]/30 text-[#9cb4cc] border border-[#7b92ad]/40">
                          {CATEGORY_LABEL_MAP[category]}
                        </span>
                        <span
                          className={`px-2 sm:px-2.5 py-0.5 text-[9px] sm:text-[10px] font-label font-bold uppercase tracking-wider rounded-md border ${
                            available
                              ? 'bg-[#141b25] text-slate-300 border-white/10'
                              : 'bg-[#2a1b1b] text-rose-300 border-rose-500/30'
                          }`}
                        >
                          STOK: {p.stok}
                        </span>
                      </div>

                      {imgSrc && (
                        <div className="group/img w-full h-44 sm:h-48 rounded-xl bg-white border border-white/10 overflow-hidden flex items-center justify-center p-3 shadow-inner">
                          <img
                            src={imgSrc}
                            alt={p.nama_barang}
                            className="w-full h-full object-contain transition-transform duration-300 ease-out group-hover/img:scale-105"
                            loading="lazy"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <h3 className="text-sm sm:text-base font-headline font-black text-white">
                          {p.nama_barang}
                        </h3>
                        <p className="text-[11px] sm:text-xs font-body text-slate-300 leading-relaxed line-clamp-3">
                          {p.deskripsi_barang}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 sm:pt-4 mt-3 sm:mt-4 border-t border-white/10 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[9px] sm:text-[10px] font-label text-slate-400 uppercase tracking-wider block font-bold">
                          Harga
                        </span>
                        <span className="text-sm sm:text-lg font-headline font-black text-[#9cb4cc] tabular-nums block">
                          Rp {Number(p.harga_jual ?? 0).toLocaleString('id-ID')}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!available}
                        onClick={() => available && onOrderClick?.()}
                        className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl flex items-center gap-1.5 text-[10px] sm:text-xs font-headline uppercase tracking-wider font-bold transition-all duration-200 ${
                          available
                            ? 'bg-white text-neutral-900 hover:bg-slate-200 cursor-pointer shadow-sm hover:scale-[1.03] active:scale-95'
                            : 'bg-[#1d2634] border border-white/10 text-slate-400 cursor-not-allowed opacity-75'
                        }`}
                      >
                        <span className="material-symbols-outlined text-sm font-bold">shopping_bag</span>
                        <span>{available ? 'Pesan' : 'Stok Habis'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </Reveal>
        )}
      </div>
    </Section>
  );
}
