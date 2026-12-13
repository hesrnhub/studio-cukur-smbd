import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import AdminSupplierResellerSection from './AdminSupplierResellerSection';

export default function AdminSupplierView() {
  const [products, setProducts] = useState<any[]>([]);
  const [inventories, setInventories] = useState<any[]>([]);

  const loadMasterItems = useCallback(async () => {
    try {
      const [prodRes, invRes] = await Promise.all([
        api.get('/products', { params: { all: 'true' } }),
        api.get('/inventaris'),
      ]);
      setProducts(Array.isArray(prodRes.data?.data) ? prodRes.data.data : []);
      setInventories(Array.isArray(invRes.data?.data) ? invRes.data.data : []);
    } catch {
      setProducts([]);
      setInventories([]);
    }
  }, []);

  useEffect(() => {
    loadMasterItems();
  }, [loadMasterItems]);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
          PENGADAAN &amp; KEMITRAAN PEMASOK
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
          MANAJEMEN SUPPLIER
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Kelola supplier produk &amp; supplier inventaris, hubungi pemasok langsung, serta catat restok barang masuk.
        </p>
      </div>

      <AdminSupplierResellerSection
        mode="supplier"
        products={products}
        inventories={inventories}
        onStockChanged={loadMasterItems}
      />
    </div>
  );
}

