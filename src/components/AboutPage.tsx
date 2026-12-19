import { ArrowRight, MapPin } from 'lucide-react';
import {
  FIRM_IMAGES,
  FIRM_NAME,
  OFFICE_LOCATIONS,
  PRACTICE_PILLARS,
} from '@/src/data/firmData';
import type { AppRoute } from '@/src/types/firm';
import { ResilientImage } from '@/src/components/ResilientImage';

interface AboutPageProps {
  onNavigate: (route: AppRoute) => void;
  onBookLocation: (cityLabel: string) => void;
}

export function AboutPage({ onNavigate, onBookLocation }: AboutPageProps) {
  return (
    <section className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                About {FIRM_NAME} · 10+ Years Standing
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
                Public Sector Rigor, Global Tax Reach &amp; Physical Advisory Chambers
              </h1>
            </div>

            <p className="text-base text-slate-600 leading-relaxed">
              {FIRM_NAME} brings over a decade of Chartered Accountancy expertise across 100+
              completed engagements—including statutory and internal audits of PSUs and government
              authorities, international taxation across UAE, UK, USA &amp; Singapore, fundamental
              stock analysis, and corporate accounting.
            </p>

            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
              <div className="aspect-square bg-slate-100">
                <ResilientImage
                  src={FIRM_IMAGES.caRaushanBhardwaj}
                  alt="CA Raushan Bhardwaj, Founder and Managing Partner of Kumar Raushan & Co."
                  className="w-full h-full object-cover object-top"
                  fallbackTitle="CA Raushan Bhardwaj"
                />
              </div>
              <div className="p-5 border-t border-slate-200">
                <p className="text-sm font-bold text-[#0B192C]">
                  CA Raushan Bhardwaj · Founder &amp; Managing Partner
                </p>
                <p className="text-xs text-[#9F7512] font-medium mt-0.5">
                  ICAI Member · 10+ Years Experience · 100+ Projects
                </p>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Consultation Modes: In-Person at Faridabad, Pitampura (Delhi) &amp; Konch (Gaya,
                  Bihar) · Online across India &amp; Global Corridors.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B192C] mb-2">
                  PSU, International Tax &amp; Equity Depth
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  From C&amp;AG-aligned PSU audits and DTAA advisory (UAE, UK, USA, Singapore) to
                  fundamental stock analysis, our work combines statutory precision with practical
                  clarity.
                </p>
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B192C] mb-2">
                  Visit In-Person or Connect Online
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Meet our Chartered Accountants face-to-face at our Faridabad, Delhi, or Gaya
                  offices—or collaborate completely online via portal, video, phone, and WhatsApp.
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="font-display text-xl font-bold text-[#0B192C]">
                  Practice Leadership &amp; Delivery Pillars
                </h2>
                <span className="text-xs text-slate-500">In-Person &amp; Online Chambers</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {PRACTICE_PILLARS.map((pillar) => (
                  <article
                    key={pillar.title}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0B192C]">
                        {pillar.title}
                      </h3>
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

            <div>
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="font-display text-xl font-bold text-[#0B192C]">
                  Physical Office Locations
                </h2>
                <span className="text-xs text-slate-500">Faridabad · New Delhi · Gaya</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {OFFICE_LOCATIONS.map((office) => (
                  <div
                    key={office.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#9F7512] flex items-center gap-1.5 mb-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        {office.region}
                      </p>
                      <h3 className="font-display text-base font-bold text-[#0B192C] mb-2">
                        {office.cityTitle}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed tabular-nums mb-4">
                        {office.address}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBookLocation(office.bookingLabel)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C] hover:text-[#9F7512] cursor-pointer self-start whitespace-nowrap"
                    >
                      Book Office Visit
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] transition-colors cursor-pointer"
              >
                Explore Services
                <ArrowRight className="w-4 h-4 text-[#D9B44A]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/book')}
                className="px-5 py-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0B192C] hover:border-[#C59B27] transition-colors cursor-pointer"
              >
                Book Consultation
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
