import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/src/lib/firebase';
import type { ConsultationServiceType } from '@/src/types/firm';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { Header } from '@/src/components/Header';
import { HeroAndAbout } from '@/src/components/HeroAndAbout';
import { ServicesAndPortfolio } from '@/src/components/ServicesAndPortfolio';
import { BookingAndContact } from '@/src/components/BookingAndContact';
import { ClientPortal } from '@/src/components/ClientPortal';
import { FaqSection } from '@/src/components/FaqSection';
import { Footer } from '@/src/components/Footer';
import { LiveChatWidget } from '@/src/components/LiveChatWidget';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [selectedService, setSelectedService] =
    useState<ConsultationServiceType>('Audit & PSU Assurance');
  const [portalRefreshSignal, setPortalRefreshSignal] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectServiceToBook = (service: ConsultationServiceType) => {
    setSelectedService(service);
    scrollToSection('book-consultation');
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Header onBookClick={() => scrollToSection('book-consultation')} />

        <main className="flex-1">
          <HeroAndAbout
            onBookClick={() => scrollToSection('book-consultation')}
            onPortalClick={() => scrollToSection('portal')}
          />

          <ServicesAndPortfolio onSelectServiceToBook={handleSelectServiceToBook} />

          <BookingAndContact
            user={user}
            selectedService={selectedService}
            onBookingCreated={() => setPortalRefreshSignal((n) => n + 1)}
          />

          <ClientPortal
            user={user}
            authReady={authReady}
            refreshSignal={portalRefreshSignal}
          />

          <FaqSection />
        </main>

        <Footer />

        <LiveChatWidget user={user} authReady={authReady} />
      </div>
    </ErrorBoundary>
  );
}
