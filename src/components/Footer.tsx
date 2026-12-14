import {
  FIRM_EMAIL,
  FIRM_NAME,
  FIRM_PHONE_DISPLAY,
  buildWhatsAppUrl,
} from '@/src/data/firmData';
import { CaEmblem } from '@/src/components/CaEmblem';

export function Footer() {
  return (
    <footer className="bg-[#07111E] text-slate-300 py-14">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#1D3557]">
          <div className="md:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <CaEmblem className="w-8 h-8 shrink-0" />
              <p className="font-display text-xl font-bold text-white">{FIRM_NAME}</p>
            </div>
            <p className="text-xs text-[#D9B44A]">
              Chartered Accountants · 10+ Years · 100+ Projects · 100% Online PAN-India Practice
            </p>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Delivering Finance, PSU &amp; Government Audits, Tax, Accounting, Bookkeeping, and
              Budgeting advisory across all Indian states through digital workflows.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <p className="text-xs font-semibold text-white mb-3">Practice Sections</p>
            <a href="#about" className="block text-slate-400 hover:text-white transition-colors">
              About the Firm
            </a>
            <a href="#services" className="block text-slate-400 hover:text-white transition-colors">
              PAN-India Services
            </a>
            <a href="#portfolio" className="block text-slate-400 hover:text-white transition-colors">
              PSU &amp; Govt Portfolio
            </a>
            <a href="#portal" className="block text-slate-400 hover:text-white transition-colors">
              Client Document Portal
            </a>
            <a href="#faq" className="block text-slate-400 hover:text-white transition-colors">
              Tax &amp; Audit FAQ
            </a>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <p className="text-xs font-semibold text-white mb-3">Online Advisory Desk</p>
            <p className="text-slate-400 text-xs leading-relaxed">
              Work Mode: 100% Online · Serving All India (No Physical Walk-In Office)
            </p>
            <p className="text-slate-300 text-xs tabular-nums">
              Phone: {FIRM_PHONE_DISPLAY}
            </p>
            <p className="text-slate-300 text-xs break-all">Email: {FIRM_EMAIL}</p>
            <div className="pt-2">
              <a
                href={buildWhatsAppUrl(
                  `Hello ${FIRM_NAME}, I would like to connect for an online CA consultation.`,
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

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {FIRM_NAME}, Chartered Accountants.
          </p>
          <p>Online PAN-India Practice · Finance · Audit · Tax · Accounting · Bookkeeping · Budgeting</p>
        </div>
      </div>
    </footer>
  );
}
