import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './sections/HeroSection';
import PricelistSection from './sections/PricelistSection';
import ProductSection from './sections/ProductSection';
import QueueSection from './sections/QueueSection';
import ReviewsSection from './sections/ReviewsSection';
import AboutSection from './sections/AboutSection';

// Halaman-halaman autentikasi:
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';

// Halaman Customer Portal:
import CustomerPortal from './pages/customer/CustomerPortal';
// Halaman Admin Portal:
import AdminPortal from './pages/admin/AdminPortal';
import { AuthProvider, useAuth } from './context/AuthContext';

function getInitialPage(): string {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/reset-password') return 'reset-password';
  if (path === '/login') return 'login';
  if (path === '/register') return 'register';
  if (path === '/forgot-password') return 'forgot-password';
  if (path === '/admin' || path === '/superadmin') return 'admin';
  if (path === '/customer') return 'customer';
  return 'home';
}

function AppContent({
  currentPage,
  setCurrentPage,
}: {
  currentPage: string;
  setCurrentPage: (page: string) => void;
}) {
  const { user, loading, logout } = useAuth();
  const [customerInitialTab, setCustomerInitialTab] = useState('antrean');

  // Guard /admin dan /customer berdasarkan hasil GET /auth/me
  useEffect(() => {
    if (loading) return;
    const role = String(user?.role || '').toLowerCase();
    const isStaff = role === 'admin' || role === 'superadmin';

    if (currentPage === 'admin' && (!user || !isStaff)) {
      setCurrentPage(user ? 'customer' : 'login');
    } else if (currentPage === 'customer' && !user) {
      setCurrentPage('login');
    }
  }, [currentPage, user, loading, setCurrentPage]);

  // Interactive mouse & touch light follower across homescreen and portals
  useEffect(() => {
    let animFrameId: number;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;
    let currentX = targetX;
    let currentY = targetY;
    let lastActiveTime = Date.now();
    let isTouching = false;

    const setCoordinates = (x: number, y: number) => {
      targetX = x;
      targetY = y;
      lastActiveTime = Date.now();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        setCoordinates(e.clientX, e.clientY);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      isTouching = true;
      if (e.touches && e.touches[0]) {
        setCoordinates(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches[0]) {
        setCoordinates(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleTouchEnd = () => {
      isTouching = false;
      lastActiveTime = Date.now();
    };

    let angle = 0;
    let lastWrittenX = -9999;
    let lastWrittenY = -9999;
    const updateMotion = () => {
      const now = Date.now();
      const isMobile = window.innerWidth < 768;

      if (isMobile && !isTouching && now - lastActiveTime > 1200) {
        angle += 0.012;
        const width = window.innerWidth;
        const height = window.innerHeight;
        targetX = width * 0.5 + Math.sin(angle) * (width * 0.26);
        targetY = height * 0.35 + Math.sin(angle * 2) * (height * 0.14);
      }

      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;

      if (Math.abs(currentX - lastWrittenX) >= 0.2 || Math.abs(currentY - lastWrittenY) >= 0.2) {
        lastWrittenX = currentX;
        lastWrittenY = currentY;
        document.documentElement.style.setProperty('--cursor-x', `${currentX.toFixed(1)}px`);
        document.documentElement.style.setProperty('--cursor-y', `${currentY.toFixed(1)}px`);
      }

      animFrameId = requestAnimationFrame(updateMotion);
    };

    animFrameId = requestAnimationFrame(updateMotion);

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []);

  useEffect(() => {
    if (currentPage !== 'home') {
      window.scrollTo(0, 0);
    }
  }, [currentPage]);

  // Navigasi Satu Pintu: berdasarkan sesi /auth/me
  const handlePortalEntry = (preferredCustomerTab = 'antrean') => {
    setCustomerInitialTab(preferredCustomerTab);
    if (user) {
      const role = String(user.role || '').toLowerCase();
      if (role === 'admin' || role === 'superadmin') {
        setCurrentPage('admin');
      } else {
        setCurrentPage('customer');
      }
    } else {
      setCurrentPage('login');
    }
  };

  if (currentPage === 'admin') {
    if (loading) {
      return (
        <div className="min-h-screen bg-[#161e29] flex items-center justify-center text-white text-sm">
          Memeriksa sesi...
        </div>
      );
    }
    const role = String(user?.role || '').toLowerCase();
    if (!user || (role !== 'admin' && role !== 'superadmin')) {
      return null;
    }
    return (
      <AdminPortal
        onNavigateHome={() => setCurrentPage('home')}
        onNavigateCustomer={() => setCurrentPage('customer')}
        onLogout={logout}
      />
    );
  }

  if (currentPage === 'customer') {
    if (loading) {
      return (
        <div className="min-h-screen bg-[#161e29] flex items-center justify-center text-white text-sm">
          Memeriksa sesi...
        </div>
      );
    }
    if (!user) {
      return null;
    }
    return (
      <CustomerPortal
        initialTab={customerInitialTab}
        onLogout={logout}
        onNavigateHome={() => setCurrentPage('home')}
        onNavigateAdmin={() => setCurrentPage('admin')}
      />
    );
  }

  if (currentPage === 'login') {
    return <LoginPage onNavigate={setCurrentPage} />;
  }
  if (currentPage === 'register') {
    return <RegisterPage onNavigate={setCurrentPage} />;
  }
  if (currentPage === 'forgot-password') {
    return <ForgotPasswordPage onNavigate={setCurrentPage} />;
  }
  if (currentPage === 'reset-password') {
    return <ResetPasswordPage onNavigate={setCurrentPage} />;
  }

  return (
    <div className="homescreen-metallic-flow relative min-h-screen w-full flex flex-col">
      {/* Dynamic spotlight layer that follows mouse cursor */}
      <div className="cursor-spotlight-overlay" aria-hidden="true" />
      <Navbar onLoginClick={() => handlePortalEntry('antrean')} onLogout={logout} />

      <main className="flex-1 w-full">
        <HeroSection />
        <PricelistSection />
        <ProductSection onOrderClick={() => handlePortalEntry('shop')} />
        <QueueSection onBookingClick={() => handlePortalEntry('booking')} />
        <AboutSection />
        <ReviewsSection />
      </main>
    </div>
  );
}

export default function App() {
  const [currentPage, setCurrentPage] = useState(getInitialPage);

  return (
    <AuthProvider onNavigate={setCurrentPage}>
      <AppContent currentPage={currentPage} setCurrentPage={setCurrentPage} />
    </AuthProvider>
  );
}
