import { useState, useEffect, useCallback } from 'react';
import AdminLiveAntreanView from './AdminLiveAntreanView';
import AdminLayananProdukView from './AdminLayananProdukView';
import AdminProdukView from './AdminProdukView';
import AdminSupplierView from './AdminSupplierView';
import AdminInventarisView from './AdminInventarisView';
import AdminRekapOmsetView from './AdminRekapOmsetView';
import AdminJadwalLiburView from './AdminJadwalLiburView';
import AdminKelolaView from './AdminKelolaView';
import AdminCabangView from './AdminCabangView';
import AdminKapsterView from './AdminKapsterView';
import AdminReviewsView from './AdminReviewsView';
import api from '../../services/api';
import { tanggalHariIni } from '../../lib/jam';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  id: string;
  label: string;
  icon: string;
  badge?: string;
}

const BASE_NAV_ITEMS: NavItem[] = [
  { id: 'live-antrean', label: 'Live Antrean', icon: 'view_kanban' },
  { id: 'layanan-produk', label: 'Katalog Layanan', icon: 'content_cut' },
  { id: 'produk', label: 'Produk & Reseller', icon: 'shopping_bag' },
  { id: 'inventaris', label: 'Inventaris & Stok', icon: 'inventory_2' },
  { id: 'supplier', label: 'Supplier', icon: 'local_shipping' },
  { id: 'kapster', label: 'Kapster', icon: 'face' },
  { id: 'rekap-omset', label: 'Rekap & Omset', icon: 'payments' },
  { id: 'ulasan', label: 'Ulasan & Rating', icon: 'star' },
  { id: 'jadwal-libur', label: 'Jadwal & Libur', icon: 'event_busy' },
];

interface AdminPortalProps {
  initialTab?: string;
  onNavigateHome?: () => void;
  onNavigateCustomer?: () => void;
  onLogout?: () => void;
}

export default function AdminPortal({
  initialTab = 'live-antrean',
  onNavigateHome,
  onNavigateCustomer,
  onLogout,
}: AdminPortalProps) {
  const { user } = useAuth();
  const role = String(user?.role || '').toLowerCase();
  const isSuperAdmin = role === 'superadmin';
  const isOwner = role === 'admin' && Boolean(user?.isOwner);

  const navItems: NavItem[] = isSuperAdmin
    ? [
        ...BASE_NAV_ITEMS,
        { id: 'cabang', label: 'Cabang', icon: 'store' },
        { id: 'kelola-admin', label: 'Kelola Admin', icon: 'manage_accounts', badge: 'DEV' },
      ]
    : isOwner
    ? [
        ...BASE_NAV_ITEMS,
        { id: 'cabang', label: 'Kelola Cabang', icon: 'store', badge: 'OWNER' },
        { id: 'kelola-admin', label: 'Kelola Staff', icon: 'manage_accounts', badge: 'OWNER' },
      ]
    : BASE_NAV_ITEMS;

  const [activeTab, setActiveTab] = useState(initialTab);
  const [shopOpen, setShopOpen] = useState<boolean | null>(null);
  const [statusReason, setStatusReason] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('admin_sidebar_collapsed', String(next));
      } catch {
        // abaikan jika storage diblokir
      }
      return next;
    });
  };

  // Status buka/tutup studio diambil dari backend (hari operasional + jam + tanggal libur)
  const loadShopStatus = useCallback(async () => {
    try {
      const res = await api.get('/queues/live');
      const isOpen = typeof res.data?.buka_sekarang === 'boolean'
        ? res.data.buka_sekarang
        : Boolean(res.data?.buka);
      setShopOpen(isOpen);
      setStatusReason(isOpen ? null : res.data?.alasan_tutup || null);
    } catch {
      setShopOpen(null);
    }
  }, []);

  useEffect(() => {
    loadShopStatus();
    const timer = setInterval(loadShopStatus, 60000);
    return () => clearInterval(timer);
  }, [loadShopStatus]);

  const toggleShopStatus = async () => {
    if (shopOpen === null || statusBusy) return;
    setStatusBusy(true);
    setStatusError('');
    try {
      await api.post('/queues/operational', {
        tanggal: tanggalHariIni(),
        buka: !shopOpen,
        ...(shopOpen
          ? { jenis: 'Manual', keterangan: 'Ditutup sementara dari dashboard admin' }
          : {}),
      });
      await loadShopStatus();
    } catch (err: any) {
      setStatusError(err.response?.data?.message || 'Gagal mengubah status studio.');
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="customer-metallic-flow min-h-screen text-neutral-900 font-body relative flex flex-col selection:bg-slate-700 selection:text-white w-full max-w-full overflow-x-hidden">
      {/* Dynamic light reflection following cursor over metallic aluminium surface */}
      <div className="cursor-spotlight-overlay" aria-hidden="true" />

      {/* Sidebar Overlay for Mobile */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Left Sidebar with Glass Metallic Effect */}
      <aside
        className={`fixed left-0 top-0 h-full w-72 z-50 flex flex-col justify-between bg-[#18212c]/95 backdrop-blur-2xl border-r border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-[width,transform] duration-300 ease-in-out ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-72'
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Right specular hairline stroke */}
        <div className="absolute inset-y-0 right-0 w-[1.5px] bg-gradient-to-b from-transparent via-white/20 to-transparent pointer-events-none" />

        {/* Desktop Collapse / Expand Edge Handle */}
        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          aria-label={sidebarCollapsed ? 'Perluas Sidebar' : 'Perkecil Sidebar'}
          title={sidebarCollapsed ? 'Perluas Sidebar' : 'Perkecil Sidebar'}
          className="hidden lg:flex absolute -right-3.5 top-6 z-50 w-7 h-7 rounded-full bg-[#1c2432] hover:bg-white text-slate-300 hover:text-neutral-900 border border-white/25 shadow-[0_4px_14px_rgba(0,0,0,0.45)] items-center justify-center cursor-pointer transition-all duration-200 hover:scale-110 active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">
            {sidebarCollapsed ? 'chevron_right' : 'chevron_left'}
          </span>
        </button>

        <div className="flex flex-col">
          {/* Logo / Brand Header with Interactive Hover (Turns White) */}
          <div
            className={`h-20 px-6 flex items-center justify-between border-b border-white/10 bg-[#131922]/80 backdrop-blur-md transition-[padding] duration-300 ${
              sidebarCollapsed ? 'lg:px-2 lg:justify-center' : ''
            }`}
          >
            <button
              type="button"
              onClick={onNavigateHome}
              className="group flex items-center gap-3 cursor-pointer text-left transition-all duration-200"
              title="Ke Beranda Studio Cukur"
            >
              {/* Box logo turns solid white on hover, text turns black, matching homescreen */}
              <div
                className={`rounded-sm border-[2.5px] border-white px-2.5 py-1 text-center tracking-tighter text-white transition-all duration-200 group-hover:bg-white group-hover:text-neutral-900 group-hover:shadow-[0_0_18px_rgba(255,255,255,0.45)] group-hover:scale-105 active:scale-95 shrink-0 ${
                  sidebarCollapsed ? 'lg:px-1.5' : ''
                }`}
              >
                <div className="font-display text-[13px] font-black leading-none group-hover:text-neutral-900 transition-colors">
                  STUDIO
                </div>
                <div className="font-display text-[13px] font-black leading-none group-hover:text-neutral-900 transition-colors">
                  CUKUR
                </div>
              </div>

              <div className={`flex flex-col ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                <span className="font-headline font-black text-xs uppercase tracking-wider text-white group-hover:text-[#a7c9f8] transition-colors leading-tight">
                  {isSuperAdmin ? 'SUPERADMIN' : isOwner ? 'OWNER DASHBOARD' : 'STAFF DASHBOARD'}
                </span>
                {isSuperAdmin ? (
                  <span className="text-[9px] font-headline font-black uppercase tracking-widest text-[#9cb4cc]">
                    DEVELOPER (VIEW-ONLY)
                  </span>
                ) : isOwner ? (
                  <span className="text-[9px] font-headline font-black uppercase tracking-widest text-amber-300">
                    AKUN PATEN OWNER
                  </span>
                ) : null}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Status Bar with Interactive Glass Glow & Tactile Scale */}
          <div className={`px-5 py-4 transition-[padding] duration-300 ${sidebarCollapsed ? 'lg:px-2.5 lg:py-3.5' : ''}`}>
            <div
              onClick={sidebarCollapsed && isOwner ? toggleShopStatus : undefined}
              title={
                sidebarCollapsed
                  ? `STATUS: ${shopOpen === null ? '...' : shopOpen ? 'BUKA' : 'TUTUP'}${isOwner ? ' (klik untuk ubah)' : ''}`
                  : undefined
              }
              className={`group/status flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#131922]/90 border border-white/10 shadow-inner transition-all duration-300 ease-out hover:scale-[1.02] hover:-translate-y-0.5 hover:border-[#a7c9f8]/40 hover:bg-[#18212d] hover:shadow-[0_10px_25px_rgba(0,0,0,0.35),0_0_15px_rgba(167,201,248,0.15)] ${
                sidebarCollapsed ? 'lg:px-0 lg:py-3 lg:justify-center lg:cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${shopOpen ? 'bg-emerald-400' : 'bg-[#e08a98]'
                      }`}
                  ></span>
                  <span
                    className={`relative inline-flex rounded-full h-2.5 w-2.5 ${shopOpen
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                      : 'bg-[#e08a98] shadow-[0_0_8px_#e08a98]'
                      }`}
                  ></span>
                </span>
                <div className={`flex flex-col min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                  <span className="font-headline text-xs font-bold tracking-wider text-white">
                    STATUS: {shopOpen === null ? '...' : shopOpen ? 'BUKA' : 'TUTUP'}
                  </span>
                  {shopOpen === false && statusReason && (
                    <span className="text-[10px] text-slate-400 truncate" title={statusReason}>
                      {statusReason}
                    </span>
                  )}
                </div>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleShopStatus();
                  }}
                  disabled={shopOpen === null || statusBusy}
                  className={`shrink-0 px-3 py-1 text-[10px] font-headline font-bold uppercase rounded-lg bg-white/10 text-slate-200 hover:bg-white hover:text-neutral-900 transition-all duration-200 cursor-pointer border border-white/10 hover:shadow-[0_0_10px_rgba(255,255,255,0.3)] hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white/10 disabled:hover:text-slate-200 ${
                    sidebarCollapsed ? 'lg:hidden' : ''
                  }`}
                >
                  {statusBusy ? '...' : shopOpen ? 'Tutup' : 'Buka'}
                </button>
              )}
            </div>
            {statusError && (
              <p className={`mt-2 px-2 text-[10px] font-medium text-[#e08a98] ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                {statusError}
              </p>
            )}
          </div>

          {/* Navigation Links with Glass Effect & Hover Glow */}
          <nav className={`px-3.5 space-y-1.5 transition-[padding] duration-300 ${sidebarCollapsed ? 'lg:px-2.5' : ''}`}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={sidebarCollapsed ? item.label : undefined}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all duration-200 text-xs font-headline uppercase tracking-wider font-bold cursor-pointer group active:scale-98 ${
                    sidebarCollapsed ? 'lg:justify-center lg:px-0 lg:py-3' : ''
                  } ${isActive
                    ? 'bg-white text-neutral-900 shadow-[0_4px_20px_rgba(255,255,255,0.25)] font-black border border-white scale-[1.02]'
                    : `text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/20 border border-transparent hover:shadow-[0_0_15px_rgba(167,201,248,0.15)] ${
                        sidebarCollapsed ? 'lg:hover:translate-x-0 hover:translate-x-1' : 'hover:translate-x-1'
                      }`
                    }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`material-symbols-outlined text-[19px] transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-neutral-900' : 'text-[#9cb4cc] group-hover:text-[#a7c9f8]'
                        }`}
                    >
                      {item.icon}
                    </span>
                    <span className={sidebarCollapsed ? 'lg:hidden' : ''}>{item.label}</span>
                  </div>
                  {item.badge && !isActive && (
                    <div className={`flex items-center gap-2 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                      <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40">
                        {item.badge}
                      </span>
                    </div>
                  )}
                  {sidebarCollapsed && item.badge && !isActive && (
                    <span className="hidden lg:block absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-300" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Portal Switchers & Logout */}
        <div
          className={`p-4 border-t border-white/10 space-y-2 bg-[#131922]/80 backdrop-blur-md transition-[padding] duration-300 ${
            sidebarCollapsed ? 'lg:p-2.5' : ''
          }`}
        >
          <button
            type="button"
            title={sidebarCollapsed ? 'Ke Beranda' : undefined}
            onClick={onNavigateHome}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-headline font-bold uppercase tracking-wider text-slate-300 hover:bg-white/10 hover:text-white transition-all duration-200 cursor-pointer border border-transparent hover:border-white/15 hover:scale-[1.02] active:scale-98 ${
              sidebarCollapsed ? 'lg:justify-center lg:px-0 lg:py-2.5' : ''
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">home</span>
            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Ke Beranda</span>
          </button>

          {onLogout && (
            <button
              type="button"
              title={sidebarCollapsed ? 'Keluar' : undefined}
              onClick={onLogout}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-headline font-bold uppercase tracking-wider text-[#e08a98] hover:bg-[#9e3546]/25 hover:text-[#f0c4cb] transition-all duration-200 cursor-pointer border border-transparent hover:border-[#c97885]/40 hover:scale-[1.02] active:scale-98 ${
                sidebarCollapsed ? 'lg:justify-center lg:px-0 lg:py-2.5' : ''
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Keluar</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Area */}
      <div
        className={`flex-1 flex flex-col w-full max-w-full min-w-0 transition-[padding] duration-300 ease-in-out ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        {/* Top Header */}
        <header
          className={`fixed top-0 left-0 right-0 h-20 bg-[#18212c]/90 backdrop-blur-xl z-40 border-b border-white/10 shadow-lg transition-[left] duration-300 ease-in-out ${
            sidebarCollapsed ? 'lg:left-20' : 'lg:left-72'
          }`}
        >
          {/* Top specular hairline stroke */}
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
          <div className="h-20 w-full px-4 lg:px-8 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white/5 text-slate-300 hover:text-white cursor-pointer hover:bg-white/10 transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">menu</span>
              </button>
              <span className="font-headline font-black text-xs sm:text-sm tracking-wider uppercase text-white">
                {isSuperAdmin
                  ? 'STUDIO CUKUR - SUPERADMIN CONSOLE'
                  : isOwner
                  ? 'STUDIO CUKUR - OWNER CONSOLE'
                  : 'STUDIO CUKUR - STAFF CONSOLE'}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="group/user flex items-center gap-3 p-1.5 rounded-2xl hover:bg-white/5 transition-all duration-200 cursor-default">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center text-white shadow-sm transition-all duration-300 ease-out group-hover/user:scale-110 ${
                    isOwner
                      ? 'bg-amber-500/20 border-amber-400/40 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                      : 'bg-[#232d3b] border-white/15'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      isOwner ? 'text-amber-300' : 'text-[#9cb4cc]'
                    }`}
                  >
                    {isSuperAdmin || isOwner ? 'shield_person' : 'person'}
                  </span>
                </div>
                <div className="hidden sm:flex flex-col text-left leading-tight">
                  <span className="font-headline text-xs font-bold text-white">
                    {user?.fullName || user?.full_name || (isSuperAdmin ? 'SuperAdmin' : isOwner ? 'Owner' : 'Staff')}
                  </span>
                  {isSuperAdmin ? (
                    <span className="font-headline text-[9px] uppercase tracking-wider text-[#9cb4cc] font-black">
                      SUPERADMIN
                    </span>
                  ) : isOwner ? (
                    <span className="font-headline text-[9px] uppercase tracking-wider text-amber-300 font-black">
                      OWNER
                    </span>
                  ) : (
                    <span className="font-headline text-[10px] uppercase tracking-wider text-[#9cb4cc] font-bold">
                      STAFF
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Main Body with Smooth Fade-Slide Transition */}
        <main className="relative pt-20 flex-1 flex flex-col min-w-0">
          <div key={activeTab} className="w-full max-w-7xl mx-auto flex-1 flex flex-col animate-fadeSlide px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-8">
            {activeTab === 'live-antrean' && <AdminLiveAntreanView />}
            {activeTab === 'layanan-produk' && <AdminLayananProdukView />}
            {activeTab === 'produk' && <AdminProdukView />}
            {activeTab === 'inventaris' && <AdminInventarisView />}
            {activeTab === 'supplier' && <AdminSupplierView />}
            {activeTab === 'kapster' && <AdminKapsterView />}
            {activeTab === 'rekap-omset' && <AdminRekapOmsetView />}
            {activeTab === 'ulasan' && <AdminReviewsView />}
            {activeTab === 'jadwal-libur' && <AdminJadwalLiburView />}
            {activeTab === 'cabang' && (isOwner || isSuperAdmin) && <AdminCabangView />}
            {activeTab === 'kelola-admin' && (isSuperAdmin || isOwner) && <AdminKelolaView />}
          </div>
        </main>
      </div>
    </div>
  );
}
