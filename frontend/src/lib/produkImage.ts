/**
 * Memetakan nama produk ke aset gambar lokal di folder public/images/products.
 * Dengan pemetaan di frontend, backend & database tidak perlu menyimpan path file gambar.
 */
export function resolveProductImage(namaBarang: string, fallbackUrl?: string): string {
  if (fallbackUrl) return fallbackUrl;
  const lower = String(namaBarang || '').toLowerCase();
  if (lower.includes('pomade')) return '/images/products/pomade.jpg';
  if (lower.includes('powder')) return '/images/products/hair-powder.jpg';
  if (lower.includes('tonic')) return '/images/products/hair-tonic.jpg';
  return '';
}

