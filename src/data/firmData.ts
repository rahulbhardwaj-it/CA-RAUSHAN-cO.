import type { ConsultationServiceType } from '@/src/types/firm';

export const FIRM_NAME = 'Kumar Raushan & Co.';
export const FIRM_EMAIL = 'Imcaraushanofficial@zohomail.in';
export const FIRM_PHONE_DISPLAY = '+91 88604 34875';
export const FIRM_WHATSAPP_NUMBER = '918860434875';

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${FIRM_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export const FIRM_IMAGES = {
  heroBoardroom: '/src/assets/images/hero_ca_boardroom_1797085580598.jpg',
  aboutOffice: '/src/assets/images/about_partners_office_1797085581979.jpg',
  portfolioManufacturing: '/src/assets/images/portfolio_manufacturing_audit_1797085582186.jpg',
  portfolioFintech: '/src/assets/images/portfolio_fintech_advisory_1797085581589.jpg',
  portfolioTrade: '/src/assets/images/portfolio_crossborder_trade_1797085583715.jpg',
};

export interface PracticeMetric {
  value: string;
  label: string;
  detail: string;
}

export const PRACTICE_METRICS: PracticeMetric[] = [
  {
    value: '10+ Years',
    label: 'Chartered Practice',
    detail: 'Dedicated ICAI practice serving PSUs, government bodies & corporates',
  },
  {
    value: '100+ Projects',
    label: 'Assignments Delivered',
    detail: 'PSU audits, government company consultancy & statutory engagements',
  },
  {
    value: 'All India',
    label: 'PAN-India Coverage',
    detail: 'Serving clients across all 28 states and 8 Union Territories',
  },
  {
    value: '100% Online',
    label: 'Digital Advisory Desk',
    detail: 'Cloud accounting, remote audit execution & encrypted portal review',
  },
];

export interface LeadershipHighlight {
  title: string;
  subtitle: string;
  summary: string;
}

export const PRACTICE_PILLARS: LeadershipHighlight[] = [
  {
    title: 'CA Kumar Raushan',
    subtitle: 'Founder & Managing Partner · 10+ Years Experience',
    summary:
      'Leads PSU audits, government company accounting consultancy, corporate taxation, and strategic financial budgeting engagements nationwide.',
  },
  {
    title: 'PSU & Government Mandate Expertise',
    subtitle: 'Public Sector & Authority Assignments',
    summary:
      'Extensive track record across statutory audits, internal audits, voucher verification, accrual accounting transitions, and grant utilization audits.',
  },
  {
    title: 'Cloud-First PAN-India Execution',
    subtitle: '100% Online Delivery Model',
    summary:
      'No walk-in bottlenecks—clients submit records securely in our SHA-256 verified portal and collaborate live over video, phone, and WhatsApp.',
  },
];

export interface ServiceDetail {
  index: string;
  title: ConsultationServiceType;
  turnaround: string;
  summary: string;
  deliverables: string[];
  featured?: boolean;
}

export const PAN_INDIA_SERVICES: ServiceDetail[] = [
  {
    index: '01',
    title: 'Audit & PSU Assurance',
    turnaround: 'C&AG & Statutory Standards',
    summary:
      'Independent statutory, internal, and concurrent audits for PSUs, government companies, autonomous authorities, and private enterprises.',
    deliverables: [
      'PSU Statutory & Internal Audit compliance',
      'CARO 2020 & IFC control testing',
      'Grant utilization & tender audit certificates',
    ],
    featured: true,
  },
  {
    index: '02',
    title: 'Tax Advisory & Filing',
    turnaround: 'PAN-India E-Filing Desk',
    summary:
      'Comprehensive Direct Tax (ITR, TDS, Form 3CD) and Indirect Tax (GST registration, monthly GSTR-1/3B, 9/9C) advisory across all states.',
    deliverables: [
      'Income Tax Return & Tax Audit (Sec 44AB)',
      'Monthly GST reconciliation & ITC optimization',
      'TDS quarterly returns & withholding advisory',
    ],
  },
  {
    index: '03',
    title: 'Finance & Budgeting',
    turnaround: 'Structured Financial Planning',
    summary:
      'Capital and operational budgeting, variance tracking, cash-flow forecasting, and project finance CMA reports for institutional growth.',
    deliverables: [
      'Annual operating & capex budget models',
      'PSU / Government project fund allocation plans',
      'CMA data & working capital assessment',
    ],
  },
  {
    index: '04',
    title: 'Accounting & Bookkeeping',
    turnaround: 'Monthly Closing Cadence',
    summary:
      'End-to-end digital bookkeeping, general ledger maintenance, Ind AS / IGAAP financial statement preparation, and accrual migration.',
    deliverables: [
      'Daily voucher entry & bank reconciliation',
      'Trial balance, P&L & Balance Sheet finalization',
      'Double-entry accrual migration for authorities',
    ],
  },
  {
    index: '05',
    title: 'PSU & Govt Consultancy',
    turnaround: '100+ Projects Track Record',
    summary:
      'Specialized accounting consultancy for Public Sector Undertakings, state corporations, municipal authorities, and government agencies.',
    deliverables: [
      'Accounting manual drafting & SOP design',
      'Fixed asset register & reconciliation drives',
      'Audit para resolution & PAC/COPU responses',
    ],
    featured: true,
  },
  {
    index: '06',
    title: 'Tax Scrutiny & Compliance',
    turnaround: '24-Hour Digital Triage',
    summary:
      'Timely online representation for Income Tax Faceless Assessments, GST DRC-01 notices, ROC filings, and statutory rectifications.',
    deliverables: [
      'Sec 143(2) & 148A notice reply drafting',
      'GST mismatch & demand notice submissions',
      'ROC annual filings (AOC-4, MGT-7) & compliance',
    ],
  },
];

export interface OnlineCoverageZone {
  zone: string;
  states: string;
  mode: string;
  mandateFocus: string;
}

export const ONLINE_COVERAGE_ZONES: OnlineCoverageZone[] = [
  {
    zone: 'North India',
    states: 'Delhi NCR, Uttar Pradesh, Haryana, Punjab, Rajasthan, Uttarakhand, J&K',
    mode: '100% Online Desk',
    mandateFocus: 'Central PSU Audits, Govt Authorities & Corporate Tax',
  },
  {
    zone: 'East & North-East',
    states: 'Bihar, Jharkhand, West Bengal, Odisha, Assam & North-Eastern States',
    mode: '100% Online Desk',
    mandateFocus: 'State Govt Undertakings, Infrastructure & Grant Audits',
  },
  {
    zone: 'West India',
    states: 'Maharashtra, Gujarat, Goa, Madhya Pradesh, Chhattisgarh',
    mode: '100% Online Desk',
    mandateFocus: 'Industrial Finance, GST Reconciliation & Budgeting',
  },
  {
    zone: 'South India',
    states: 'Karnataka, Tamil Nadu, Telangana, Andhra Pradesh, Kerala',
    mode: '100% Online Desk',
    mandateFocus: 'IT/Tech Accounting, Bookkeeping & Virtual CFO Retainers',
  },
];

export interface PortfolioCase {
  id: string;
  sector: 'PSU & Govt Audit' | 'Finance & Budgeting' | 'Tax & Accounting';
  clientType: string;
  location: string;
  title: string;
  outcomeMetric: string;
  challenge: string;
  resolution: string;
  image: string;
  imageAlt: string;
}

export const PORTFOLIO_CASES: PortfolioCase[] = [
  {
    id: 'psu-internal-audit',
    sector: 'PSU & Govt Audit',
    clientType: 'Central & State Public Sector Undertakings',
    location: 'PAN-India Online & Unit Audits',
    title: 'Statutory & Internal Audit of Multi-Unit PSU Operations & Grant Compliance',
    outcomeMetric: '35+ PSU & Govt Authority Audits Completed',
    challenge:
      'Complex multi-unit expenditure ledgers, unadjusted advances, and pending audit paras across regional depots risked delayed statutory closure.',
    resolution:
      'Executed structured digital voucher audits, reconciled inter-unit balances, and delivered clean compliance working papers ahead of board deadlines.',
    image: FIRM_IMAGES.portfolioManufacturing,
    imageAlt: 'Industrial public sector facility audited by Kumar Raushan & Co.',
  },
  {
    id: 'govt-accounting-consultancy',
    sector: 'Finance & Budgeting',
    clientType: 'Government Company & Urban Authority',
    location: 'PAN-India Remote Advisory',
    title: 'Accrual Accounting Migration, Asset Register & Annual Budgeting Framework',
    outcomeMetric: '100% Audit Para Closure & Unified Budget Tracking',
    challenge:
      'Legacy cash-based registers made departmental variance tracking, capital budgeting, and utilization reporting slow and error-prone.',
    resolution:
      'Designed an accrual-compliant chart of accounts, standardized monthly bookkeeping SOPs, and built variance-tracked departmental budgets.',
    image: FIRM_IMAGES.portfolioFintech,
    imageAlt: 'Modern institutional office representing government accounting and finance consultancy.',
  },
  {
    id: 'pan-india-tax-bookkeeping',
    sector: 'Tax & Accounting',
    clientType: 'Multi-State Trading & Infrastructure Group',
    location: 'PAN-India Online Retainer',
    title: 'End-to-End Online Bookkeeping, GST Reconciliation & Corporate Tax Filing',
    outcomeMetric: '65+ Corporate & MSME Retainers Served Online',
    challenge:
      'Growing operations across multiple states struggled with monthly GST 2B mismatches, TDS delays, and fragmented bookkeeping.',
    resolution:
      'Centralized daily accounting via our digital vault, automated monthly GST/TDS checklists, and delivered timely tax audit filings online.',
    image: FIRM_IMAGES.portfolioTrade,
    imageAlt: 'National logistics and trade hub representing PAN-India tax and accounting services.',
  },
];

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  organization: string;
  city: string;
  mandate: string;
  quote: string;
  impact: string;
}

export const CLIENT_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 't1',
    name: 'Rajeshwar Prasad',
    role: 'General Manager (Finance)',
    organization: 'State Infrastructure Development Corporation',
    city: 'Patna · Online Mandate',
    mandate: 'PSU Accounting Consultancy & Audit',
    quote:
      'Kumar Raushan & Co. brought clear discipline to our backlog of un-reconciled contractor advances and fixed asset schedules. Even working completely through digital document exchange and online reviews, their audit team closed our statutory observations smoothly.',
    impact: '3 years of ledger schedules reconciled on schedule',
  },
  {
    id: 't2',
    name: 'Shalini Verma',
    role: 'Accounts Officer',
    organization: 'Regional Urban Development Authority',
    city: 'New Delhi · Online Mandate',
    mandate: 'Budgeting & Utilization Certification',
    quote:
      'Transitioning our authority’s grant tracking and annual budgeting into structured monthly variance reports saved weeks during review meetings. Their responsiveness over phone, WhatsApp, and the document portal was dependable throughout the financial year.',
    impact: '100% timely utilization & budget compliance',
  },
  {
    id: 't3',
    name: 'Anirudh Kulkarni',
    role: 'Director',
    organization: 'Kulkarni Industrial Logistics Pvt. Ltd.',
    city: 'Pune · Online Retainer',
    mandate: 'Tax, Accounting & Bookkeeping',
    quote:
      'Having no physical office friction is actually an advantage with Kumar Raushan & Co.—we upload GST invoices and bank statements straight to the portal, get weekly bookkeeping updates, and never miss a TDS or advance tax deadline.',
    impact: '36 consecutive monthly GST & TDS filings with zero penalties',
  },
  {
    id: 't4',
    name: 'Deepak Nair',
    role: 'Managing Partner',
    organization: 'Nair Precision Engineering Co.',
    city: 'Bengaluru · Online Retainer',
    mandate: 'Finance, Budgeting & Tax Audit',
    quote:
      'Over our multi-year engagement, CA Kumar Raushan’s team handled our cash-flow budgeting, bank CMA projections, and Section 44AB tax audit seamlessly online. Clear fees, practical tax guidance, and prompt query resolution.',
    impact: 'Working capital facility renewed with zero audit remarks',
  },
];

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export const TAX_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Online Practice Model',
    question: 'How does Kumar Raushan & Co. deliver audits and CA services 100% online?',
    answer:
      'We operate as a digital-first PAN-India practice with no physical walk-in office. Clients upload financial records, tally backups, and notices through our SHA-256 verified Client Portal, while all consultations, ledger walkthroughs, and status reviews happen seamlessly over scheduled video calls, phone (+91 88604 34875), and WhatsApp.',
  },
  {
    id: 'faq-2',
    category: 'PSU & Govt Consultancy',
    question: 'Do you undertake audits and accounting consultancy for PSUs and Government Authorities?',
    answer:
      'Yes. With over 10 years of experience and 100+ completed projects, we regularly conduct statutory audits, internal audits, fixed asset verification, accrual accounting transitions, and financial consultancy for Public Sector Undertakings, government companies, and statutory authorities across India.',
  },
  {
    id: 'faq-3',
    category: 'Accounting & Budgeting',
    question: 'What is included in your monthly Accounting, Bookkeeping, and Budgeting retainers?',
    answer:
      'Our retainers cover daily/weekly voucher bookkeeping, bank and ledger reconciliations, TDS & GST computation, monthly P&L and cash-flow statements, annual operating budgets, and budget-vs-actual variance reports tailored for businesses and institutions.',
  },
  {
    id: 'faq-4',
    category: 'Direct Tax & Scrutiny',
    question: 'What should I do if I receive an Income Tax notice under Section 143(2) or 148A?',
    answer:
      'Upload the notice PDF inside our Client Portal or flag an Urgent Query in the Live CA Desk right away. We review your AIS, Form 26AS, and return data online and draft a legally structured response well before the statutory response window closes.',
  },
  {
    id: 'faq-5',
    category: 'GST & Tax Audit',
    question: 'When is a Tax Audit under Section 44AB mandatory, and do you handle multi-state GST?',
    answer:
      'A Tax Audit under Section 44AB is mandatory when business turnover exceeds ₹1 Cr (or ₹10 Cr if 95%+ of receipts and payments are digital) or professional receipts exceed ₹50 Lakhs. We handle complete Form 3CD tax audits and multi-state GST filings online across India.',
  },
  {
    id: 'faq-6',
    category: 'Client Portal Security',
    question: 'How safe is sharing financial statements and tax documents in your Client Portal?',
    answer:
      'Your portal vault is protected by verified Google authentication and owner-isolated database rules. Every uploaded document is fingerprinted with a browser-computed SHA-256 checksum so only you and the reviewing CA partner can access and verify your compliance records.',
  },
];
