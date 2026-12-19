import {
  FIRM_EMAIL,
  FIRM_NAME,
  FIRM_PHONE_DISPLAY,
  OFFICE_LOCATIONS,
  buildWhatsAppUrl,
} from '@/src/data/firmData';
import type { AppRoute } from '@/src/types/firm';
import { CaEmblem } from '@/src/components/CaEmblem';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

const FOOTER_LINKS: { label: string; route: AppRoute }[] = [
  { label: 'Home Overview', route: '/' },
  { label: 'About the Firm', route: '/about' },
  { label: 'Services & Global Tax', route: '/services' },
  { label: 'Income Tax Calculator', route: '/tax-calculator' },
  { label: 'PSU & Govt Portfolio', route: '/portfolio' },
  { label: 'Client & Admin Portal', route: '/portal' },
  { label: 'Tax & Audit FAQ', route: '/faq' },
  { label: 'Book Consultation', route: '/book' },
];

export function Footer({ onNavigate }: FooterProps) {
  const handleLink = (e: React.MouseEvent, route: AppRoute) => {
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="bg-[#07111E] text-slate-300 py-14">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#1D3557]">
          <div className="md:col-span-4 space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <CaEmblem className="w-8 h-8 shrink-0" />
              <p className="font-display text-xl font-bold text-white">{FIRM_NAME}</p>
            </div>
            <p className="text-xs text-[#D9B44A]">
              Chartered Accountants · 10+ Years · 100+ Projects · Online &amp; In-Person
            </p>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              PSU &amp; Government Audits, International Taxation (UAE, UK, USA, Singapore), Stock
              &amp; Equity Analysis, Accounting, Bookkeeping, and Budgeting.
            </p>
            <div className="pt-2 space-y-1 text-xs">
              <p className="text-slate-300 tabular-nums">Phone: {FIRM_PHONE_DISPLAY}</p>
              <p className="text-slate-300 break-all">Email: {FIRM_EMAIL}</p>
              <div className="pt-1">
                <a
                  href={buildWhatsAppUrl(
                    `Hello ${FIRM_NAME}, I would like to connect for a CA consultation.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#D9B44A] hover:underline"
                >
                  WhatsApp Advisory Desk ({FIRM_PHONE_DISPLAY})
                </a>
              </div>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <p className="text-xs font-semibold text-white mb-3">Practice Pages</p>
            {FOOTER_LINKS.map((item) => (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => handleLink(e, item.route)}
                className="block text-slate-400 hover:text-white transition-colors text-xs"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="md:col-span-5 space-y-3 text-xs">
            <p className="text-xs font-semibold text-white">
              Physical Offices &amp; Online Consultation
            </p>
            {OFFICE_LOCATIONS.map((office) => (
              <div key={office.id} className="space-y-0.5">
                <p className="font-semibold text-slate-200">{office.cityTitle}</p>
                <p className="text-slate-400 leading-relaxed tabular-nums">{office.address}</p>
              </div>
            ))}
            <p className="text-slate-400 pt-1">
              Online Desk: Serving All India + UAE, UK, USA &amp; Singapore via Video &amp; Portal
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {FIRM_NAME}, Chartered Accountants.
          </p>
          <p>
            Faridabad · Pitampura (Delhi) · Gaya (Bihar) · Online Global Practice
          </p>
        </div>
      </div>
    </footer>
  );
}
