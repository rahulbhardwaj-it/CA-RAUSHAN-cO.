import { ArrowRight, MessageCircle } from 'lucide-react';
import {
  FIRM_IMAGES,
  FIRM_NAME,
  FIRM_PHONE_DISPLAY,
  PRACTICE_METRICS,
  PRACTICE_PILLARS,
  buildWhatsAppUrl,
} from '@/src/data/firmData';
import { ResilientImage } from '@/src/components/ResilientImage';
import { CaEmblem } from '@/src/components/CaEmblem';

interface HeroAndAboutProps {
  onBookClick: () => void;
  onPortalClick: () => void;
}

export function HeroAndAbout({ onBookClick, onPortalClick }: HeroAndAboutProps) {
  const whatsappGeneralUrl = buildWhatsAppUrl(
    `Hello ${FIRM_NAME}, I would like to discuss an online CA consultation for finance, audit, tax, accounting, or budgeting.`,
  );

  return (
    <>
      <section id="top" className="bg-[#0B192C] text-white border-b border-[#1D3557]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium tracking-wider text-[#D9B44A] mb-4">
                  Chartered Accountants · 100% Online Practice · Services Across India
                </p>
                <h1
                  className="font-display font-bold text-white leading-[1.1] tracking-tight text-balance mb-6"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
                >
                  PAN-India Finance, Audit &amp; Tax Advisory—Delivered 100% Online
                </h1>
                <p className="text-base lg:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                  With over 10 years of Chartered Accountancy experience and 100+ completed
                  projects—including statutory and internal audits of PSUs and accounting
                  consultancy for government companies and authorities—{FIRM_NAME} serves
                  institutions and businesses nationwide without physical office bottlenecks.
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onBookClick}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#C59B27] text-[#07111E] text-sm font-bold hover:bg-[#D9B44A] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    Book Online Consultation
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onPortalClick}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-slate-600 text-slate-100 text-sm font-semibold hover:border-[#D9B44A] hover:text-[#D9B44A] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Client Portal
                  </button>
                </div>

                <div className="pt-4 border-t border-[#1D3557] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
                  <span>Finance · Audit · Tax · Accounting · Bookkeeping · Budgeting</span>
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
                  alt="Online advisory and audit review session for Kumar Raushan & Co."
                  className="w-full h-full object-cover"
                  fallbackTitle={`${FIRM_NAME} Online Advisory`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07111E]/85 via-[#07111E]/20 to-transparent pointer-events-none" />
                <div className="absolute bottom-0 inset-x-0 p-6 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#D9B44A] font-medium">
                      Digital-First PAN-India Practice · 100+ Completed Projects
                    </p>
                    <p className="text-sm text-slate-100 font-medium mt-1">
                      Trusted across PSUs, Government Authorities, and Private Enterprises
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

      <section id="about" className="py-20 lg:py-24 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                  About {FIRM_NAME} · 10+ Years Standing
                </p>
                <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
                  Built for Public Sector Rigor &amp; Seamless Online Execution
                </h2>
              </div>

              <p className="text-base text-slate-600 leading-relaxed">
                {FIRM_NAME} brings over a decade of Chartered Accountancy expertise across more than
                100 completed engagements—ranging from statutory and internal audits of Public Sector
                Undertakings (PSUs) and government companies to day-to-day bookkeeping, budgeting,
                and tax compliance for growing enterprises across India.
              </p>

              <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                <div className="aspect-[4/3]">
                  <ResilientImage
                    src={FIRM_IMAGES.aboutOffice}
                    alt="Chartered Accountant statutory review desk with Indian tax and audit volumes"
                    className="w-full h-full object-cover"
                    fallbackTitle="Chartered Statutory Practice"
                  />
                </div>
                <div className="p-5 border-t border-slate-200">
                  <p className="text-xs text-slate-500">
                    Work Mode: 100% Online · PAN-India Service Delivery · No Physical Office Required
                  </p>
                  <p className="text-sm font-semibold text-[#0B192C] mt-1">
                    Fast digital onboarding, encrypted document sharing, and direct CA access.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0B192C] mb-2">
                    PSU &amp; Government Authority Depth
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    From C&amp;AG-aligned PSU audit protocols to accrual accounting consultancy for
                    government authorities, our documentation stands up to institutional scrutiny.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0B192C] mb-2">
                    Zero Geographical Constraints
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Because our practice operates online nationwide, you work directly with
                    experienced Chartered Accountants from anywhere in India via portal, call, or
                    WhatsApp.
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-4">
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    Practice Leadership &amp; Delivery Pillars
                  </h3>
                  <span className="text-xs text-slate-500">PAN-India Online Chambers</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {PRACTICE_PILLARS.map((pillar) => (
                    <article
                      key={pillar.title}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                    >
                      <div>
                        <h4 className="font-display text-lg font-bold text-[#0B192C]">
                          {pillar.title}
                        </h4>
                        <p className="text-xs font-semibold text-[#9F7512] mt-1">
                          {pillar.subtitle}
                        </p>
                        <p className="text-sm text-slate-600 leading-relaxed mt-3">
                          {pillar.summary}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
