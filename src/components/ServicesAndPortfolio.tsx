import { useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Globe,
  Quote,
} from 'lucide-react';
import {
  CLIENT_TESTIMONIALS,
  ONLINE_COVERAGE_ZONES,
  PAN_INDIA_SERVICES,
  PORTFOLIO_CASES,
} from '@/src/data/firmData';
import type { ConsultationServiceType } from '@/src/types/firm';
import { ResilientImage } from '@/src/components/ResilientImage';

interface ServicesAndPortfolioProps {
  onSelectServiceToBook: (service: ConsultationServiceType) => void;
}

type PortfolioFilter =
  | 'All'
  | 'PSU & Govt Audit'
  | 'Finance & Budgeting'
  | 'Tax & Accounting';
type ZoneFilter =
  | 'All'
  | 'North India'
  | 'East & North-East'
  | 'West India'
  | 'South India';

export function ServicesAndPortfolio({
  onSelectServiceToBook,
}: ServicesAndPortfolioProps) {
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('All');
  const [portfolioFilter, setPortfolioFilter] = useState<PortfolioFilter>('All');
  const [testimonialIndex, setTestimonialIndex] = useState(0);

  const visibleZones =
    zoneFilter === 'All'
      ? ONLINE_COVERAGE_ZONES
      : ONLINE_COVERAGE_ZONES.filter((z) => z.zone === zoneFilter);

  const visibleCases =
    portfolioFilter === 'All'
      ? PORTFOLIO_CASES
      : PORTFOLIO_CASES.filter((item) => item.sector === portfolioFilter);

  const currentTestimonial = CLIENT_TESTIMONIALS[testimonialIndex];

  const handlePrevTestimonial = () => {
    setTestimonialIndex((prev) =>
      prev === 0 ? CLIENT_TESTIMONIALS.length - 1 : prev - 1,
    );
  };

  const handleNextTestimonial = () => {
    setTestimonialIndex((prev) =>
      prev === CLIENT_TESTIMONIALS.length - 1 ? 0 : prev + 1,
    );
  };

  return (
    <>
      <section id="services" className="py-20 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                Core CA Services · All Over India
              </p>
              <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
                Finance, Audit, Tax, Accounting, Bookkeeping &amp; Budgeting
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Every service line is delivered 100% online across India, backed by 10+ years of
              practical execution for PSUs, government bodies, and private enterprises.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
            {PAN_INDIA_SERVICES.map((service) => (
              <article
                key={service.index}
                className={`rounded-xl border p-6 lg:p-7 flex flex-col justify-between transition-colors duration-150 ${
                  service.featured
                    ? 'bg-[#0B192C] border-[#0B192C] text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-4 text-xs mb-4">
                    <span
                      className={`font-mono font-medium tabular-nums ${
                        service.featured ? 'text-[#D9B44A]' : 'text-[#9F7512]'
                      }`}
                    >
                      {service.index}. Service Desk
                    </span>
                    <span className={service.featured ? 'text-slate-300' : 'text-slate-500'}>
                      {service.turnaround}
                    </span>
                  </div>

                  <h3
                    className={`font-display text-xl font-bold mb-3 ${
                      service.featured ? 'text-white' : 'text-[#0B192C]'
                    }`}
                  >
                    {service.title}
                  </h3>

                  <p
                    className={`text-sm leading-relaxed mb-5 ${
                      service.featured ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {service.summary}
                  </p>

                  <ul
                    className={`space-y-2 text-xs mb-6 border-t pt-4 ${
                      service.featured
                        ? 'border-[#1D3557] text-slate-200'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    {service.deliverables.map((deliverable) => (
                      <li key={deliverable} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className={service.featured ? 'text-[#D9B44A]' : 'text-[#9F7512]'}
                        >
                          —
                        </span>
                        <span>{deliverable}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectServiceToBook(service.title)}
                  className={`inline-flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer self-start whitespace-nowrap ${
                    service.featured
                      ? 'text-[#D9B44A] hover:text-white'
                      : 'text-[#0B192C] hover:text-[#9F7512]'
                  }`}
                >
                  Book {service.title}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </article>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 lg:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-5 border-b border-slate-200">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0B192C]">
                  PAN-India Online Service Coverage (No Walk-In Office Needed)
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Serving PSUs, government authorities, and businesses in every Indian state via
                  secure digital workflows.
                </p>
              </div>

              <div
                role="group"
                aria-label="Filter PAN-India online zones"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start"
              >
                {(
                  [
                    'All',
                    'North India',
                    'East & North-East',
                    'West India',
                    'South India',
                  ] as ZoneFilter[]
                ).map((zone) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setZoneFilter(zone)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      zoneFilter === zone
                        ? 'bg-[#0B192C] text-white'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    {zone}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleZones.map((item) => (
                <div
                  key={item.zone}
                  className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-display text-base font-bold text-[#0B192C]">
                        {item.zone}
                      </span>
                      <span className="text-xs text-[#9F7512] font-medium">{item.mode}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed mb-2">{item.states}</p>
                  </div>
                  <p className="text-xs font-medium text-slate-800 pt-2 border-t border-slate-100 flex items-start gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#9F7512] shrink-0 mt-0.5" />
                    <span>{item.mandateFocus}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="portfolio" className="py-20 lg:py-24 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                Portfolio · 100+ Projects Completed
              </p>
              <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
                PSU Audits, Government Consultancy &amp; Corporate Mandates
              </h2>
            </div>

            <div
              role="group"
              aria-label="Filter portfolio mandates"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start"
            >
              {(
                [
                  'All',
                  'PSU & Govt Audit',
                  'Finance & Budgeting',
                  'Tax & Accounting',
                ] as PortfolioFilter[]
              ).map((sector) => (
                <button
                  key={sector}
                  type="button"
                  onClick={() => setPortfolioFilter(sector)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    portfolioFilter === sector
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {sector}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 mb-16">
            {visibleCases.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] overflow-hidden border-b border-slate-200">
                    <ResilientImage
                      src={item.image}
                      alt={item.imageAlt}
                      className="w-full h-full object-cover"
                      fallbackTitle={item.clientType}
                    />
                  </div>
                  <div className="p-6">
                    <p className="text-xs text-slate-500 mb-2">
                      {item.sector} · {item.location}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#0B192C] leading-snug mb-3">
                      {item.title}
                    </h3>
                    <p className="text-sm font-semibold text-[#9F7512] tabular-nums mb-4">
                      {item.outcomeMetric}
                    </p>
                    <div className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
                      <p>
                        <strong className="text-[#0B192C] font-semibold">Challenge:</strong>{' '}
                        {item.challenge}
                      </p>
                      <p>
                        <strong className="text-[#0B192C] font-semibold">Resolution:</strong>{' '}
                        {item.resolution}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                  <span>{item.clientType}</span>
                  <a
                    href="#book-consultation"
                    className="font-semibold text-[#0B192C] hover:text-[#9F7512] whitespace-nowrap"
                  >
                    Discuss Similar Project
                  </a>
                </div>
              </article>
            ))}
          </div>

          <div
            aria-label="Client Testimonials"
            className="bg-[#0B192C] text-white rounded-xl border border-[#1D3557] p-8 lg:p-12"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 mb-8 border-b border-[#1D3557]">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#D9B44A] mb-1.5">
                  Client Testimonials
                </p>
                <h3 className="font-display text-2xl lg:text-3xl font-bold text-white">
                  Endorsed by PSU Finance Heads, Authorities &amp; Business Directors
                </h3>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs text-slate-300 font-mono tabular-nums mr-2">
                  0{testimonialIndex + 1} / 0{CLIENT_TESTIMONIALS.length}
                </span>
                <button
                  type="button"
                  onClick={handlePrevTestimonial}
                  aria-label="Previous client testimonial"
                  className="w-11 h-11 rounded-lg border border-[#2C4A75] text-white hover:border-[#D9B44A] hover:text-[#D9B44A] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextTestimonial}
                  aria-label="Next client testimonial"
                  className="w-11 h-11 rounded-lg border border-[#2C4A75] text-white hover:border-[#D9B44A] hover:text-[#D9B44A] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8">
                <Quote className="w-8 h-8 text-[#D9B44A] mb-4" aria-hidden="true" />
                <blockquote className="font-display text-xl lg:text-2xl text-white leading-relaxed mb-6">
                  “{currentTestimonial.quote}”
                </blockquote>
                <p className="text-sm font-semibold text-[#D9B44A] tabular-nums">
                  Verified Outcome: {currentTestimonial.impact}
                </p>
              </div>

              <div className="lg:col-span-4 bg-[#132642] border border-[#223B61] rounded-xl p-6">
                <p className="text-xs text-slate-300 mb-2">
                  {currentTestimonial.mandate} · {currentTestimonial.city}
                </p>
                <p className="font-display text-xl font-bold text-white">
                  {currentTestimonial.name}
                </p>
                <p className="text-sm text-[#D9B44A] font-medium mt-1">
                  {currentTestimonial.role}
                </p>
                <p className="text-sm text-slate-300 mt-1">{currentTestimonial.organization}</p>

                <div className="flex items-center gap-2 mt-6 pt-5 border-t border-[#223B61]">
                  {CLIENT_TESTIMONIALS.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTestimonialIndex(idx)}
                      aria-label={`View testimonial from ${item.name}`}
                      className={`h-2 rounded-sm transition-all cursor-pointer ${
                        idx === testimonialIndex
                          ? 'w-8 bg-[#D9B44A]'
                          : 'w-4 bg-[#2C4A75] hover:bg-slate-400'
                      }`}
                    />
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
