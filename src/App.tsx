import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/src/lib/firebase';
import type { AppRoute, ConsultationServiceType } from '@/src/types/firm';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { Header } from '@/src/components/Header';
import { HomePage } from '@/src/components/HomePage';
import { AboutPage } from '@/src/components/AboutPage';
import { ServicesPage } from '@/src/components/ServicesPage';
import { TaxCalculator } from '@/src/components/TaxCalculator';
import { PortfolioPage } from '@/src/components/PortfolioPage';
import { BookingAndContact } from '@/src/components/BookingAndContact';
import { ClientPortal } from '@/src/components/ClientPortal';
import { FaqSection } from '@/src/components/FaqSection';
import { Footer } from '@/src/components/Footer';
import { LiveChatWidget } from '@/src/components/LiveChatWidget';
import { LoginPage, type LoginRoleMode } from '@/src/components/LoginPage';

function parseAppRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/about':
      return '/about';
    case '/services':
      return '/services';
    case '/tax-calculator':
      return '/tax-calculator';
    case '/portfolio':
      return '/portfolio';
    case '/faq':
      return '/faq';
    case '/book':
    case '/contact':
      return '/book';
    case '/login':
    case '/portal':
      return '/portal';
    default:
      return '/';
  }
}

function getInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return '/';
  return parseAppRoute(window.location.pathname);
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  '/': 'Kumar Raushan & Co. — Online PAN-India Chartered Accountants',
  '/about': 'About — Kumar Raushan & Co.',
  '/services': 'PAN-India Services — Kumar Raushan & Co.',
  '/tax-calculator': 'Income Tax Calculator — Kumar Raushan & Co.',
  '/portfolio': 'PSU & Govt Portfolio — Kumar Raushan & Co.',
  '/faq': 'Tax & Audit FAQ — Kumar Raushan & Co.',
  '/book': 'Book Consultation — Kumar Raushan & Co.',
  '/portal': 'Client & Admin Portal — Kumar Raushan & Co.',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [, setVerificationTick] = useState(0);
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(getInitialRoute);
  const [loginRole, setLoginRole] = useState<LoginRoleMode>('client');
  const [selectedService, setSelectedService] =
    useState<ConsultationServiceType>('Audit & PSU Assurance');
  const [selectedCity, setSelectedCity] = useState<string>('Online / Video (PAN-India)');
  const [prefillNotes, setPrefillNotes] = useState<string>('');
  const [portalRefreshSignal, setPortalRefreshSignal] = useState(0);

  useEffect(() => {
    document.title = ROUTE_TITLES[currentRoute];
  }, [currentRoute]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && !firebaseUser.emailVerified) {
        try {
          await firebaseUser.reload();
          await firebaseUser.getIdToken(true);
        } catch {
          // Ignore offline/reload errors
        }
      }
      setUser(auth.currentUser ?? firebaseUser);
      setVerificationTick((t) => t + 1);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentRoute(parseAppRoute(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((route: AppRoute) => {
    if (window.location.pathname !== route) {
      window.history.pushState({}, '', route);
    }
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleContinueToPortal = (role: LoginRoleMode) => {
    setLoginRole(role);
    navigate('/portal');
  };

  const handleSelectServiceToBook = (service: ConsultationServiceType) => {
    setSelectedService(service);
    navigate('/book');
  };

  const handleSelectLocationToBook = (cityLabel: string) => {
    setSelectedCity(cityLabel);
    navigate('/book');
  };

  const handleBookTaxReview = (summaryNote: string) => {
    setSelectedService('Tax Advisory & Filing');
    setPrefillNotes(summaryNote);
    navigate('/book');
  };

  const isVerifiedUser = Boolean(user && user.emailVerified);

  const renderPage = () => {
    switch (currentRoute) {
      case '/about':
        return (
          <AboutPage
            onNavigate={navigate}
            onBookLocation={handleSelectLocationToBook}
          />
        );
      case '/services':
        return <ServicesPage onSelectServiceToBook={handleSelectServiceToBook} />;
      case '/tax-calculator':
        return <TaxCalculator onBookTaxReview={handleBookTaxReview} />;
      case '/portfolio':
        return <PortfolioPage onNavigate={navigate} />;
      case '/faq':
        return <FaqSection onBookClick={() => navigate('/book')} />;
      case '/book':
        return (
          <BookingAndContact
            user={user}
            selectedService={selectedService}
            selectedCity={selectedCity}
            prefillNotes={prefillNotes}
            onBookingCreated={() => setPortalRefreshSignal((n) => n + 1)}
            onOpenPortal={() => navigate('/portal')}
          />
        );
      case '/portal':
        if (!authReady) {
          return (
            <section className="py-24 bg-slate-50 border-b border-slate-200">
              <div className="max-w-3xl mx-auto px-6 text-center text-sm text-slate-600">
                Verifying portal session...
              </div>
            </section>
          );
        }
        if (!user || !user.emailVerified) {
          return (
            <LoginPage
              user={user}
              initialRole={loginRole}
              onBackHome={() => navigate('/')}
              onContinueToPortal={handleContinueToPortal}
              onVerificationConfirmed={() => setVerificationTick((t) => t + 1)}
            />
          );
        }
        return (
          <ClientPortal
            user={user}
            authReady={authReady}
            refreshSignal={portalRefreshSignal}
            preferredRole={loginRole}
          />
        );
      default:
        return (
          <HomePage
            isSignedIn={isVerifiedUser}
            onNavigate={navigate}
            onBookLocation={handleSelectLocationToBook}
          />
        );
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Header user={user} currentRoute={currentRoute} onNavigate={navigate} />

        <main className="flex-1">{renderPage()}</main>

        <Footer onNavigate={navigate} />

        <LiveChatWidget
          user={user}
          authReady={authReady}
          onOpenPortal={() => navigate('/portal')}
        />
      </div>
    </ErrorBoundary>
  );
}
