import { useState, useEffect } from 'react';
import CustomerAntreanView from './CustomerAntreanView';
import CustomerBookingView from './CustomerBookingView';
import CustomerPricelistView from './CustomerPricelistView';
import CustomerShopView from './CustomerShopView';
import CustomerRiwayatView from './CustomerRiwayatView';
import CustomerTiketSayaView from './CustomerTiketSayaView';
import TicketModal from './modals/TicketModal';
import SlotUnavailableModal from './modals/SlotUnavailableModal';
import CancelBookingModal from './modals/CancelBookingModal';
import ReviewModal from './modals/ReviewModal';
import { useAuth } from '../../context/AuthContext';
import { studio } from '../../data/studio';

const NAV_TABS = [
  { id: 'antrean', label: 'ANTREAN' },
  { id: 'booking', label: 'BOOKING' },
  { id: 'pricelist', label: 'PRICELIST' },
  { id: 'shop', label: 'PRODUK' },
  { id: 'riwayat', label: 'RIWAYAT' },
  { id: 'tiket-saya', label: 'TIKET SAYA' },
];

export default function CustomerPortal({
  initialTab = 'antrean',
  onLogout,
  onNavigateHome,
  onNavigateAdmin,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewTicketInfo, setReviewTicketInfo] = useState<{
    id: string;
    jenis: 'layanan' | 'produk';
    code: string;
    service: string;
    branchName?: string;
    barberName?: string;
  }>({ id: '', jenis: 'layanan', code: '-', service: '-' });
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [preselectedTreatment, setPreselectedTreatment] = useState<string | null>(null);
  const [cancelNotice, setCancelNotice] = useState('');
  const [queueRefreshKey, setQueueRefreshKey] = useState(0);

  useEffect(() => {
    if (!cancelNotice) return;
    const timer = setTimeout(() => setCancelNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [cancelNotice]);

  const { user: activeUser, logout } = useAuth();
  const userName = activeUser?.fullName || 'Customer';
  const role = String(activeUser?.role || '').toLowerCase();
  const isAdmin = role === 'admin' || role === 'superadmin';
  const isOwner = role === 'admin' && Boolean(activeUser?.isOwner);

  const handleTabChange = (tab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleLogout = async () => {
    if (onLogout) {
      await onLogout();
    } else {
      await logout();
    }
  };

  const handleOpenTicket = (ticket: any) => {
    setSelectedTicket(ticket || null);
    setIsTicketModalOpen(true);
  };

  const handleBookingSuccess = (bookingData: any) => {
    setSelectedTicket(bookingData || null);
    setActiveTab('tiket-saya');
    window.scrollTo({ top: 0, behavior: 'instant' });
    setIsTicketModalOpen(true);
  };

  return (
    <div className="customer-metallic-flow font-body text-neutral-900 min-h-screen flex flex-col selection:bg-slate-700 selection:text-white w-full max-w-full overflow-x-hidden">
      {/* Dynamic light reflection following cursor over metallic aluminium surface */}
      <div className="cursor-spotlight-overlay" aria-hidden="true" />

      {/* ================= DESKTOP & MOBILE HEADER ================= */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#18212c]/90 backdrop-blur-xl border-b border-white/10 shadow-lg w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4 w-full">
          {/* Brand Logo: Hover turns background solid white and text black like homescreen */}
          <button
            type="button"
            onClick={() => {
              if (onNavigateHome) {
                onNavigateHome();
              } else {
                handleTabChange('antrean');
              }
            }}
            className="group flex items-center shrink-0 cursor-pointer text-left"
            title="Studio Cukur Boyolali"
          >
            <div className="rounded-sm border-[2px] sm:border-[2.5px] border-white px-2 sm:px-2.5 py-0.5 sm:py-1 text-center tracking-tighter text-white transition-colors duration-200 group-hover:bg-white group-hover:text-neutral-900">
              <div className="font-display text-[12px] sm:text-[14px] font-black leading-none group-hover:text-neutral-900 transition-colors">
                STUDIO
              </div>
              <div className="font-display text-[12px] sm:text-[14px] font-black leading-none group-hover:text-neutral-900 transition-colors">
                CUKUR
              </div>
            </div>
          </button>

          {/* Desktop Navigation Links with Smooth Active Transitions & Glow */}
          <nav className="hidden md:flex items-center gap-2 font-headline text-xs uppercase tracking-wider">
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`relative px-4 py-2 rounded-xl transition-all duration-200 cursor-pointer active:scale-95 ${isActive
                    ? 'bg-white/20 text-white border border-white/30 shadow-[0_2px_14px_rgba(255,255,255,0.18)] font-black'
                    : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent font-bold'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* User Profile Capsule with Person Icon & Name Placement */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="group/user flex items-center gap-2 sm:gap-3 p-1 sm:p-1.5 rounded-2xl hover:bg-white/5 transition-all duration-200 cursor-default">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#232d3b] border border-white/15 flex items-center justify-center text-white shadow-sm transition-all duration-300 ease-out group-hover/user:scale-110 group-hover/user:border-[#a7c9f8]/50 group-hover/user:shadow-[0_0_12px_rgba(167,201,248,0.25)] shrink-0">
                <span className="material-symbols-outlined text-[16px] sm:text-[18px] text-[#9cb4cc]">person</span>
              </div>
              <div className="flex flex-col text-left leading-tight max-w-[85px] sm:max-w-[140px]">
                <span className="font-headline text-[11px] sm:text-xs font-bold text-white truncate">
                  {userName}
                </span>
            <span className="font-headline text-[8px] sm:text-[10px] uppercase tracking-wider text-[#9cb4cc] font-bold">
                  {role === 'superadmin' ? 'SUPERADMIN' : isOwner ? 'OWNER' : isAdmin ? 'STAFF' : 'CUSTOMER'}
                </span>
              </div>
            </div>

            {isAdmin && onNavigateAdmin && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#232d3b] hover:bg-[#2b3747] border border-white/15 flex items-center justify-center text-white hover:border-[#a7c9f8]/40 hover:shadow-[0_0_15px_rgba(167,201,248,0.25)] transition-all cursor-pointer active:scale-95"
                title="Masuk ke Konsol Admin"
              >
                <span className="material-symbols-outlined text-[16px] sm:text-[18px] text-slate-300">admin_panel_settings</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#232d3b] hover:bg-[#9e3546]/25 text-xs text-slate-300 hover:text-[#f0c4cb] border border-white/10 hover:border-[#c97885]/40 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
              title="Keluar"
            >
              <span className="material-symbols-outlined text-[15px] sm:text-[16px]">logout</span>
              <span className="hidden lg:inline text-[11px] font-headline uppercase font-bold">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Floating Notification Toast (e.g. after cancelling ticket) */}
      {cancelNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 sm:top-24 right-4 left-4 sm:left-auto sm:min-w-[320px] sm:max-w-md z-50 p-3.5 sm:p-4 rounded-2xl bg-[#132822]/95 backdrop-blur-xl border border-emerald-400/45 text-emerald-100 text-xs sm:text-sm flex items-center justify-between gap-3 shadow-[0_18px_40px_rgba(0,0,0,0.55),0_0_20px_rgba(52,211,153,0.2)] animate-fadeSlide"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[20px] text-emerald-400 shrink-0">check_circle</span>
            <span className="font-semibold leading-snug">{cancelNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setCancelNotice('')}
            aria-label="Tutup notifikasi"
            className="text-emerald-300/80 hover:text-white cursor-pointer p-0.5 shrink-0 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* ================= MAIN CONTENT VIEW WITH SMOOTH TRANSITION ================= */}
      <main className="pt-16 sm:pt-20 min-h-screen flex-1 flex flex-col w-full max-w-full min-w-0 overflow-x-hidden relative z-10">
        <div key={activeTab} className="w-full max-w-full min-w-0 flex-1 flex flex-col">
          {activeTab === 'antrean' && (
            <CustomerAntreanView
              refreshKey={queueRefreshKey}
              onOpenTicket={handleOpenTicket}
              onCancelTicket={(ticket) => {
                setSelectedTicket(ticket);
                setIsCancelModalOpen(true);
              }}
            />
          )}
          {activeTab === 'booking' && (
            <CustomerBookingView
              preselectedTreatment={preselectedTreatment}
              onSlotFull={() => setIsSlotModalOpen(true)}
              onBookingSuccess={handleBookingSuccess}
            />
          )}
          {activeTab === 'pricelist' && (
            <CustomerPricelistView
              onNavigateToBooking={(treatmentName) => {
                if (treatmentName) {
                  setPreselectedTreatment(treatmentName);
                }
                handleTabChange('booking');
              }}
            />
          )}
          {activeTab === 'shop' && <CustomerShopView />}
          {activeTab === 'riwayat' && (
            <CustomerRiwayatView
              refreshKey={queueRefreshKey}
              onOpenTicket={handleOpenTicket}
              onReviewTicket={(item) => {
                setReviewTicketInfo({
                  id: item.id,
                  jenis: item.jenis === 'produk' ? 'produk' : 'layanan',
                  code: item.nomor || '-',
                  service: item.treatment || '-',
                  branchName: item.nama_cabang || undefined,
                  barberName: item.nama_kapster || undefined,
                });
                setIsReviewModalOpen(true);
              }}
            />
          )}
          {activeTab === 'tiket-saya' && (
            <CustomerTiketSayaView
              refreshKey={queueRefreshKey}
              onNavigateToBooking={() => handleTabChange('booking')}
              onCancelTicket={(ticket) => {
                setSelectedTicket(ticket);
                setIsCancelModalOpen(true);
              }}
            />
          )}
        </div>
      </main>

      {/* ================= MOBILE BOTTOM NAVIGATION ================= */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#161e29]/95 backdrop-blur-xl border-t border-white/10 px-1.5 pt-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom,0px))] flex items-center justify-around shadow-[0_-10px_25px_rgba(0,0,0,0.5)]">
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const icons = {
            antrean: 'door_front',
            booking: 'calendar_month',
            pricelist: 'format_list_bulleted',
            shop: 'shopping_bag',
            riwayat: 'history',
            'tiket-saya': 'confirmation_number',
          };
          const labels = {
            antrean: 'Antrean',
            booking: 'Booking',
            pricelist: 'Harga',
            shop: 'Produk',
            riwayat: 'Riwayat',
            'tiket-saya': 'Tiket',
          };
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`flex-1 min-w-0 max-w-[62px] flex flex-col items-center py-1 px-1 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer ${isActive
                ? 'bg-white/15 text-white font-black shadow-sm border border-white/20'
                : 'text-slate-400 hover:text-white border border-transparent'
                }`}
            >
              <span className={`material-symbols-outlined text-[19px] transition-transform duration-200 ${isActive ? 'scale-110 text-white' : 'text-slate-400'}`}>
                {icons[tab.id]}
              </span>
              <span className={`text-[9px] font-headline mt-0.5 uppercase tracking-tight truncate w-full text-center ${isActive ? 'font-black text-white' : 'font-semibold'}`}>
                {labels[tab.id]}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ================= FOOTER ================= */}
      <footer className="relative z-10 w-full bg-[#161e29]/95 backdrop-blur-md mt-16 pb-28 md:pb-8 border-t border-white/10 text-slate-300">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="flex flex-col space-y-1.5">
              <div className="flex items-center gap-2 text-white font-headline font-bold text-xs uppercase tracking-wider">
                <span className="material-symbols-outlined text-[18px] text-[#9cb4cc]">storefront</span>
                <span>LOKASI STUDIO</span>
              </div>
              <p className="font-body text-xs text-slate-300">
                Griya pasific Indah E16 , Randusari, Teras, Boyolali
              </p>
            </div>
            <div className="flex flex-col space-y-1.5">
              <div className="flex items-center gap-2 text-white font-headline font-bold text-xs uppercase tracking-wider">
                <span className="material-symbols-outlined text-[18px] text-[#9cb4cc]">schedule</span>
                <span>JAM OPERASIONAL</span>
              </div>
              <p className="font-body text-xs text-slate-300">
                {studio.hariBuka}: <strong className="text-white font-bold">{studio.jamBuka} - {studio.jamTutup} WIB</strong>
              </p>
            </div>
            <div className="flex flex-col space-y-1.5">
              <div className="flex items-center gap-2 text-white font-headline font-bold text-xs uppercase tracking-wider">
                <span className="material-symbols-outlined text-[18px] text-[#9cb4cc]">chat</span>
                <span>WHATSAPP &amp; BANTUAN</span>
              </div>
              <p className="font-body text-xs text-slate-300">
                Hubungi kami : <strong className="text-white font-bold tabular-nums">+62 815-4834-0065</strong>
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* ================= MODALS ================= */}
      <TicketModal
        isOpen={isTicketModalOpen}
        onClose={() => setIsTicketModalOpen(false)}
        ticketData={{
          token: selectedTicket?.nomor || '-',
          nama: userName,
          tanggal: (() => {
            const raw = selectedTicket?.tanggal || selectedTicket?.waktu || '-';
            return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.trim())
              ? raw.trim().slice(0, 10)
              : raw;
          })(),
          waktu: selectedTicket?.jam_mulai ? `${selectedTicket.jam_mulai}${selectedTicket.jam_selesai ? ` - ${selectedTicket.jam_selesai}` : ''} WIB` : '-',
          layanan: selectedTicket?.treatment || '-',
          total: selectedTicket?.nominal || selectedTicket?.harga ? `Rp ${Number(selectedTicket.nominal || selectedTicket.harga).toLocaleString('id-ID')}` : '-',
          status: selectedTicket?.status || 'MENUNGGU',
        }}
      />

      <SlotUnavailableModal
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        onViewQueue={() => {
          setIsSlotModalOpen(false);
          handleTabChange('antrean');
        }}
        slotTime="-"
        slotDate="-"
      />

      <CancelBookingModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirm={() => {
          const nomor = selectedTicket?.nomor ? ` (${selectedTicket.nomor})` : '';
          setCancelNotice(`Tiket antrean${nomor} berhasil dibatalkan.`);
          setQueueRefreshKey((k) => k + 1);
          setSelectedTicket(null);
        }}
        ticketId={selectedTicket?.id || ''}
        ticketCode={selectedTicket?.nomor || '-'}
        ticketTime={selectedTicket?.jam_mulai || '-'}
        ticketDate={selectedTicket?.tanggal || selectedTicket?.waktu || ''}
      />

      <ReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        bookingId={reviewTicketInfo.id}
        reviewType={reviewTicketInfo.jenis}
        ticketCode={reviewTicketInfo.code}
        serviceName={reviewTicketInfo.service}
        branchName={reviewTicketInfo.branchName}
        barberName={reviewTicketInfo.barberName}
        onSubmitSuccess={() => setQueueRefreshKey((k) => k + 1)}
      />
    </div>
  );
}

export { CustomerPortal };
