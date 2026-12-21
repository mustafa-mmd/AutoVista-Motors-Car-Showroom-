import { useEffect } from 'react';
import Lenis from 'lenis';
import { Toaster } from 'sonner';
import { AutoVistaAssistant } from './components/AutoVistaAssistant.tsx';
import { Footer } from './components/Footer.tsx';
import { Navbar } from './components/Navbar.tsx';
import { RouterProvider, useRouter } from './lib/router.tsx';
import { VehicleMediaProvider } from './lib/vehicle-media.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CarDetailPage } from './pages/CarDetailPage.tsx';
import { ChatPage } from './pages/ChatPage.tsx';
import { ComparePage } from './pages/ComparePage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { FinancePage } from './pages/FinancePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { InventoryPage } from './pages/InventoryPage.tsx';
import { ServicesPage } from './pages/ServicesPage.tsx';
import { TestDrivePage } from './pages/TestDrivePage.tsx';

function SmoothScrollManager() {
  const { pathname } = useRouter();

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

function RouteView() {
  const { pathname } = useRouter();
  const normalized = pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  if (normalized === '/cars') return <InventoryPage />;
  if (normalized.startsWith('/cars/')) {
    const carId = decodeURIComponent(normalized.slice('/cars/'.length));
    return <CarDetailPage carId={carId} />;
  }
  if (normalized === '/compare') return <ComparePage />;
  if (normalized === '/test-drive') return <TestDrivePage />;
  if (normalized === '/finance') return <FinancePage />;
  if (normalized === '/services') return <ServicesPage />;
  if (normalized === '/chat') return <ChatPage />;
  if (normalized === '/contact') return <ContactPage />;
  if (normalized === '/admin') return <AdminPage />;
  return <HomePage />;
}

export default function App() {
  return (
    <RouterProvider>
      <VehicleMediaProvider>
        <SmoothScrollManager />
        <div className="min-h-screen flex flex-col bg-[#0B0B0F] text-white font-sans">
          <Navbar />
          <main className="flex-1">
            <RouteView />
          </main>
          <Footer />
          <AutoVistaAssistant />
          <Toaster
            theme="dark"
            position="top-right"
            toastOptions={{
              style: {
                background: '#121218',
                border: '1px solid rgba(255,255,255,0.12)',
                color: '#ffffff',
              },
            }}
          />
        </div>
      </VehicleMediaProvider>
    </RouterProvider>
  );
}
