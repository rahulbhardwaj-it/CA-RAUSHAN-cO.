import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { FIRM_NAME, TAX_FAQS, buildWhatsAppUrl } from '@/src/data/firmData';

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(TAX_FAQS[0].id);

  const whatsappFaqUrl = buildWhatsAppUrl(
    `Hello ${FIRM_NAME}, I have a query regarding online CA, audit, tax, or accounting services.`,
  );

  return (
    <section id="faq" className="py-20 lg:py-24 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
              Frequently Asked Questions
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance mb-4">
              Clarity on Indian Tax Notices, Audits &amp; Portal Security
            </h2>
            <p className="text-base text-slate-600 leading-relaxed mb-6">
              Direct answers from our senior partners on Faceless Assessments, GSTR-2B
              reconciliations, FEMA compliance, and encrypted client document exchange.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6">
              <h3 className="font-display text-lg font-bold text-[#0B192C] mb-2">
                Facing an Imminent Statutory Deadline?
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Reach our rapid-response tax desk directly via WhatsApp or open the Live CA Desk
                drawer at the bottom right.
              </p>
              <a
                href={whatsappFaqUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#D9B44A]" />
                Ask on WhatsApp Desk
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-slate-200 border-t border-b border-slate-200">
            {TAX_FAQS.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div key={faq.id} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full flex items-start justify-between gap-4 text-left cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#9F7512] mb-1">{faq.category}</p>
                      <span className="font-display text-lg font-bold text-[#0B192C] leading-snug block">
                        {faq.question}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#0B192C] shrink-0 mt-1 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="mt-3 pr-8 text-sm text-slate-600 leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
