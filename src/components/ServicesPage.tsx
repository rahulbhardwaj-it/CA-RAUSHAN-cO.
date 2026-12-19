import { useState } from 'react';
import { ArrowRight, Globe, LineChart, ShieldCheck } from 'lucide-react';
import {
  INTERNATIONAL_TAX_DESKS,
  ONLINE_COVERAGE_ZONES,
  PAN_INDIA_SERVICES,
  STOCK_ANALYSIS_PILLARS,
} from '@/src/data/firmData';
import type { ConsultationServiceType } from '@/src/types/firm';

interface ServicesPageProps {
  onSelectServiceToBook: (service: ConsultationServiceType) => void;
}

type ZoneFilter =
  | 'All'
  | 'North India'
  | 'East & North-East'
  | 'West & South India'
  | 'International Desk';

export function ServicesPage({ onSelectServiceToBook }: ServicesPageProps) {
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('All');

  const visibleZones =
    zoneFilter === 'All'
      ? ONLINE_COVERAGE_ZONES
      : ONLINE_COVERAGE_ZONES.filter((z) => z.zone === zoneFilter);

  return (
    <section className="py-16 lg:py-20 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
              Domestic &amp; Global CA Services · Online &amp; In-Person Offices
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
              Audit, Finance, International Tax (UAE, UK, USA, Singapore) &amp; Stock Analysis
            </h1>
          </div>
          <p className="text-sm text-slate-600 max-w-md leading-relaxed">
            Visit us in Faridabad, Pitampura (Delhi), or Konch (Gaya, Bihar)—or work 100% online
            across India and global corridors backed by 10+ years of practice.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
          {PAN_INDIA_SERVICES.map((service) => (
            <article
              key={service.index}
              className={`rounded-xl border p-6 lg:p-7 flex flex-col justify-between transition-colors duration-150 ${
                service.featured
                  ? 'lg:col-span-2 bg-[#0B192C] border-[#0B192C] text-white'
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

                <h2
                  className={`font-display text-xl font-bold mb-3 ${
                    service.featured ? 'text-white' : 'text-[#0B192C]'
                  }`}
                >
                  {service.title}
                </h2>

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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
          <div className="lg:col-span-7 bg-[#0B192C] text-white rounded-xl border border-[#1D3557] p-6 lg:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-3">
                <p className="text-xs font-semibold tracking-wider text-[#D9B44A]">
                  Cross-Border &amp; DTAA Desk
                </p>
                <Globe className="w-4 h-4 text-[#D9B44A]" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white mb-2">
                International Taxation: UAE, UK, USA &amp; Singapore
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mb-6">
                Structured cross-border tax planning, Double Taxation Avoidance Agreement (DTAA)
                relief, NRI repatriation certificates (15CA/15CB), and foreign asset disclosures.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {INTERNATIONAL_TAX_DESKS.map((item) => (
                  <div
                    key={item.country}
                    className="bg-[#132642] border border-[#223B61] rounded-lg p-4 space-y-1.5"
                  >
                    <h3 className="font-display text-base font-bold text-white">
                      {item.country}
                    </h3>
                    <p className="text-xs font-medium text-[#D9B44A]">{item.treatyFocus}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.deliverables}</p>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onSelectServiceToBook('International Taxation (UAE, UK, USA, Singapore)')
              }
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#C59B27] text-[#07111E] text-sm font-bold hover:bg-[#D9B44A] transition-colors self-start whitespace-nowrap cursor-pointer"
            >
              Book International Tax Consultation
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 lg:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-3">
                <p className="text-xs font-semibold tracking-wider text-[#9F7512]">
                  Fundamental Equity &amp; Capital Gains
                </p>
                <LineChart className="w-4 h-4 text-[#0B192C]" />
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0B192C] mb-2">
                CA-Led Stock &amp; Equity Analysis
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Financial statement deep-dives, corporate governance red-flag screening, and accurate
                STCG/LTCG/F&amp;O tax structuring for equity investors.
              </p>

              <div className="space-y-4 mb-6">
                {STOCK_ANALYSIS_PILLARS.map((pillar) => (
                  <div
                    key={pillar.title}
                    className="bg-white border border-slate-200 rounded-lg p-4"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="font-display text-sm font-bold text-[#0B192C]">
                        {pillar.title}
                      </h3>
                      <ShieldCheck className="w-4 h-4 text-[#9F7512] shrink-0" />
                    </div>
                    <p className="text-xs font-medium text-[#9F7512] mb-1">
                      {pillar.metricScope}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{pillar.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectServiceToBook('Stock & Equity Analysis')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] transition-colors self-start whitespace-nowrap cursor-pointer"
            >
              Book Stock &amp; Equity Review
              <ArrowRight className="w-4 h-4 text-[#D9B44A]" />
            </button>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 lg:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-5 border-b border-slate-200">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B192C]">
                PAN-India, International &amp; Physical Office Coverage
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Visit our chambers in Faridabad, Delhi (Pitampura), or Gaya (Bihar)—or connect
                100% online across India, UAE, UK, USA &amp; Singapore.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter service coverage zones"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start"
            >
              {(
                [
                  'All',
                  'North India',
                  'East & North-East',
                  'West & South India',
                  'International Desk',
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
  );
}
