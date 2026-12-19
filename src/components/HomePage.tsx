import {
  ArrowRight,
  Briefcase,
  Building2,
  Calculator,
  CalendarCheck,
  ExternalLink,
  FolderKanban,
  Globe,
  HelpCircle,
  Lock,
  MapPin,
  MessageCircle,
} from 'lucide-react';
import {
  FIRM_IMAGES,
  FIRM_NAME,
  FIRM_PHONE_DISPLAY,
  OFFICE_LOCATIONS,
  PRACTICE_METRICS,
  buildWhatsAppUrl,
} from '@/src/data/firmData';
import type { AppRoute } from '@/src/types/firm';
import { ResilientImage } from '@/src/components/ResilientImage';
import { CaEmblem } from '@/src/components/CaEmblem';

interface HomePageProps {
  isSignedIn: boolean;
  onNavigate: (route: AppRoute) => void;
  onBookLocation: (cityLabel: string) => void;
}

interface QuickDirectoryCard {
  route: AppRoute;
  title: string;
  subtitle: string;
  description: string;
  icon: typeof Briefcase;
}

const DIRECTORY_CARDS: QuickDirectoryCard[] = [
  {
    route: '/about',
    title: 'About the Firm',
    subtitle: '10+ Years · Online & 3 Offices',
    description:
      'Meet CA Raushan Bhardwaj and explore our PSU audit, government consultancy, and regional chambers.',
    icon: Building2,
  },
  {
    route: '/services',
    title: 'Tax, Audit & Stock Analysis',
    subtitle: 'India · UAE · UK · USA · Singapore',
    description:
      'PSU audits, domestic & international taxation, fundamental stock analysis, accounting, and budgeting.',
    icon: Briefcase,
  },
  {
    route: '/tax-calculator',
    title: 'Income Tax Calculator',
    subtitle: 'Old vs New Tax Regime',
    description:
      'Compare estimated Indian Income Tax liabilities with Standard Deduction, 80C/80D, 87A rebate, and slab tables.',
    icon: Calculator,
  },
  {
    route: '/portfolio',
    title: 'PSU & Global Portfolio',
    subtitle: '100+ Completed Projects',
    description:
      'Review representative public sector audits, cross-border tax mandates, and verified client testimonials.',
    icon: FolderKanban,
  },
  {
    route: '/portal',
    title: 'Client & Admin Portal',
    subtitle: 'Login & SHA-256 Vault',
    description:
      'Sign in directly inside the Portal to share compliance documents, track bookings, and message Live CA Desk.',
    icon: Lock,
  },
  {
    route: '/faq',
    title: 'Tax & Audit FAQ',
    subtitle: 'Domestic & DTAA Queries',
    description:
      'Answers on office visits vs online mode, UAE/UK/USA/Singapore DTAA, stock analysis, and Section 44AB.',
    icon: HelpCircle,
  },
];

export function HomePage({ isSignedIn, onNavigate, onBookLocation }: HomePageProps) {
  const whatsappGeneralUrl = buildWhatsAppUrl(
    `Hello ${FIRM_NAME}, I would like to schedule a consultation (online or at one of your offices) for tax, audit, international taxation, or stock analysis.`,
  );

  return (
    <>
      <section className="bg-[#0B192C] text-white border-b border-[#1D3557]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium tracking-wider text-[#D9B44A] mb-4">
                  Chartered Accountants · Online Worldwide &amp; Offices in Faridabad, Delhi &amp; Gaya
                </p>
                <h1
                  className="font-display font-bold text-white leading-[1.1] tracking-tight text-balance mb-6"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
                >
                  PAN-India &amp; International Tax, Audit &amp; Stock Advisory
                </h1>
                <p className="text-base lg:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                  With 10+ years of Chartered Accountancy experience and 100+ completed
                  projects—covering PSU audits, international taxation across UAE, UK, USA &amp;
                  Singapore, and fundamental stock analysis—{FIRM_NAME} serves you online or in
                  person at Faridabad, Pitampura (Delhi), and Gaya.
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('/book')}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#C59B27] text-[#07111E] text-sm font-bold hover:bg-[#D9B44A] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Book Online or Office Visit
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('/portal')}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-slate-600 text-slate-100 text-sm font-semibold hover:border-[#D9B44A] hover:text-[#D9B44A] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSignedIn ? 'Open Client Portal' : 'Client & Admin Portal'}
                  </button>
                </div>

                <div className="pt-4 border-t border-[#1D3557] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
                  <span>
                    Audit · International Tax (UAE, UK, USA, SG) · Stock Analysis · Bookkeeping
                  </span>
                  <a
                    href={whatsappGeneralUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#D9B44A] hover:underline font-medium whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp {FIRM_PHONE_DISPLAY}
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#1D3557]">
                <ResilientImage
                  src={FIRM_IMAGES.heroBoardroom}
                  alt="Advisory and audit review session for Kumar Raushan & Co."
                  className="w-full h-full object-cover"
                  fallbackTitle={`${FIRM_NAME} Advisory Chambers`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07111E]/85 via-[#07111E]/20 to-transparent pointer-events-none" />
                <div className="absolute bottom-0 inset-x-0 p-6 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#D9B44A] font-medium">
                      Visit Faridabad, Delhi &amp; Gaya Offices · Connect Online Worldwide
                    </p>
                    <p className="text-sm text-slate-100 font-medium mt-1">
                      Trusted across PSUs, Government Authorities, Global NRIs &amp; Investors
                    </p>
                  </div>
                  <CaEmblem className="w-10 h-10 shrink-0 hidden sm:block" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Practice Metrics" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0 lg:divide-x lg:divide-slate-200">
            {PRACTICE_METRICS.map((metric, idx) => (
              <div key={metric.label} className={idx === 0 ? 'lg:pr-8' : 'lg:px-8'}>
                <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums">
                  {metric.value}
                </p>
                <p className="text-sm font-semibold text-[#9F7512] mt-1">{metric.label}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{metric.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                Practice Directory
              </p>
              <h2 className="font-display text-3xl font-bold text-[#0B192C] tracking-tight">
                Dedicated Practice Modules &amp; Tools
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/book')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B192C] hover:text-[#9F7512] cursor-pointer self-start"
            >
              <CalendarCheck className="w-4 h-4 text-[#9F7512]" />
              Schedule Consultation Directly
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DIRECTORY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.route}
                  type="button"
                  onClick={() => onNavigate(card.route)}
                  className="text-left bg-white border border-slate-200 hover:border-[#C59B27] rounded-xl p-6 flex flex-col justify-between transition-colors cursor-pointer group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <span className="text-xs font-medium text-[#9F7512]">
                        {card.subtitle}
                      </span>
                      <Icon className="w-5 h-5 text-[#0B192C] group-hover:text-[#9F7512] transition-colors" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#0B192C] mb-2">
                      {card.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-5">
                      {card.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C] group-hover:text-[#9F7512]">
                    Open Page
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-label="Physical Office Locations and Online Consultation"
        className="py-16 lg:py-20 bg-white border-b border-slate-200"
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                In-Person Chambers &amp; Online Consultation
              </p>
              <h2 className="font-display text-3xl font-bold text-[#0B192C] tracking-tight text-balance">
                Visit Our Physical Offices or Connect Online
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onBookLocation('Online / Video (PAN-India)')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#D9B44A]" />
              Connect Online (India · UAE · UK · USA · SG)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {OFFICE_LOCATIONS.map((office) => (
              <article
                key={office.id}
                className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9F7512] font-medium mb-3">
                    <span>{office.region}</span>
                    <MapPin className="w-4 h-4 text-[#0B192C] shrink-0" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C] mb-2.5">
                    {office.cityTitle}
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed mb-3 tabular-nums">
                    {office.address}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums mb-5">{office.hours}</p>
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onBookLocation(office.bookingLabel)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C] hover:text-[#9F7512] cursor-pointer whitespace-nowrap"
                  >
                    Book Visit Here
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.mapsQuery)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0B192C] whitespace-nowrap"
                  >
                    Directions
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
