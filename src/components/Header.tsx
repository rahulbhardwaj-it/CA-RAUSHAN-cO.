import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { CaEmblem } from '@/src/components/CaEmblem';
import { FIRM_NAME } from '@/src/data/firmData';
import type { AppRoute } from '@/src/types/firm';

interface HeaderProps {
  user: User | null;
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const DESKTOP_NAV_ITEMS: { label: string; route: AppRoute }[] = [
  { label: 'About', route: '/about' },
  { label: 'Services', route: '/services' },
  { label: 'Tax Calculator', route: '/tax-calculator' },
  { label: 'Portfolio', route: '/portfolio' },
  { label: 'FAQ', route: '/faq' },
  { label: 'Portal', route: '/portal' },
];

export function Header({ user, currentRoute, onNavigate }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleRouteClick = (e: React.MouseEvent, route: AppRoute) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <a
          href="/"
          onClick={(e) => handleRouteClick(e, '/')}
          className="inline-flex items-center gap-2.5 font-display text-lg lg:text-xl font-bold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C59B27]"
        >
          <CaEmblem className="w-8 h-8 shrink-0" />
          <span>{FIRM_NAME}</span>
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {DESKTOP_NAV_ITEMS.map((item) => {
            const isActive = currentRoute === item.route;
            const label =
              item.route === '/portal' && user?.emailVerified
                ? 'Portal (Signed In)'
                : item.label;
            return (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => handleRouteClick(e, item.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1 border-b-2 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C59B27] ${
                  isActive
                    ? 'text-[#0B192C] font-semibold border-[#C59B27]'
                    : 'text-slate-600 hover:text-[#0B192C] border-transparent hover:border-[#C59B27]'
                }`}
              >
                {label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/book"
            onClick={(e) => handleRouteClick(e, '/book')}
            className={`hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27] ${
              currentRoute === '/book'
                ? 'bg-[#C59B27] text-[#07111E] hover:bg-[#D9B44A]'
                : 'bg-[#0B192C] text-white hover:bg-[#132642]'
            }`}
          >
            Book Consultation
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-[#0B192C] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-1.5">
          <a
            href="/"
            onClick={(e) => handleRouteClick(e, '/')}
            className={`block py-2 text-sm font-medium ${
              currentRoute === '/' ? 'text-[#0B192C] font-semibold' : 'text-slate-700'
            }`}
          >
            Home
          </a>
          {DESKTOP_NAV_ITEMS.map((item) => (
            <a
              key={item.route}
              href={item.route}
              onClick={(e) => handleRouteClick(e, item.route)}
              className={`block py-2 text-sm font-medium ${
                currentRoute === item.route
                  ? 'text-[#0B192C] font-semibold'
                  : 'text-slate-700 hover:text-[#0B192C]'
              }`}
            >
              {item.route === '/portal'
                ? user
                  ? 'Portal (Account & Admin Console)'
                  : 'Portal (Client / Admin Login)'
                : item.label}
            </a>
          ))}
          <a
            href="/book"
            onClick={(e) => handleRouteClick(e, '/book')}
            className="block text-center w-full mt-3 px-4 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] transition-colors"
          >
            Book Consultation
          </a>
        </div>
      )}
    </header>
  );
}
