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
  caRaushanBhardwaj: '/assets/aistudio/CA_Raushan_Bhardwaj_0a14bf2b.jpeg',
  portfolioManufacturing: '/src/assets/images/portfolio_manufacturing_audit_1797085582186.jpg',
  portfolioFintech: '/src/assets/images/portfolio_fintech_advisory_1797085581589.jpg',
  portfolioTrade: '/src/assets/images/portfolio_crossborder_trade_1797085583715.jpg',
};

export interface OfficeLocation {
  id: string;
  cityTitle: string;
  region: string;
  address: string;
  bookingLabel: string;
  hours: string;
  mapsQuery: string;
}

export const OFFICE_LOCATIONS: OfficeLocation[] = [
  {
    id: 'faridabad',
    cityTitle: 'Faridabad Office (Delhi NCR)',
    region: 'Haryana · Sector 91',
    address:
      'Plot No. 25A, Palla 1, Chajjan Nagar, Sector 91, Near Ashoka Enclave, Faridabad – 121003',
    bookingLabel: 'In-Person: Faridabad (Sector 91, 121003)',
    hours: 'Mon – Sat · 10:00 AM – 06:30 PM IST',
    mapsQuery: 'Plot No 25A Palla 1 Chajjan Nagar Sector 91 Near Ashoka Enclave Faridabad 121003',
  },
  {
    id: 'delhi-pitampura',
    cityTitle: 'Pitampura Office (New Delhi)',
    region: 'North-West Delhi',
    address: '111, SSG Majesty Mall, Near DCP Office, Pitampura, Delhi – 110034',
    bookingLabel: 'In-Person: Delhi (Pitampura, 110034)',
    hours: 'Mon – Sat · 10:00 AM – 06:30 PM IST',
    mapsQuery: '111 SSG Majesty Mall Near DCP Office Pitampura Delhi 110034',
  },
  {
    id: 'gaya-konch',
    cityTitle: 'Konch Office (Gaya, Bihar)',
    region: 'Gaya District · Bihar',
    address: 'Konch Dih, Konch, Gaya, Bihar – 824207',
    bookingLabel: 'In-Person: Gaya (Konch, Bihar 824207)',
    hours: 'Mon – Sat · 10:00 AM – 06:30 PM IST',
    mapsQuery: 'Konch Dih Konch Gaya Bihar 824207',
  },
];

export interface InternationalJurisdiction {
  country: string;
  treatyFocus: string;
  deliverables: string;
}

export const INTERNATIONAL_TAX_DESKS: InternationalJurisdiction[] = [
  {
    country: 'United Arab Emirates (UAE)',
    treatyFocus: 'UAE Corporate Tax (9%), Free Zone Structuring & India-UAE DTAA',
    deliverables:
      'TRC residency certification, NRI repatriation (Form 15CA/15CB), and cross-border entity structuring between India and Dubai/Abu Dhabi.',
  },
  {
    country: 'United Kingdom (UK)',
    treatyFocus: 'India-UK DTAA, Foreign Tax Credit (Form 67) & Cross-Border Payroll',
    deliverables:
      'UK-India residency tie-breaker analysis, dividend/royalty withholding relief, and Schedule FA compliance for UK assets and ESOPs.',
  },
  {
    country: 'United States (USA)',
    treatyFocus: 'US-India DTAA, W-8BEN / Form 67 Credit & Global Income Reporting',
    deliverables:
      'RSU/ESOP foreign asset reporting, US LLC/C-Corp cross-border Indian tax optimization, and double taxation relief filings.',
  },
  {
    country: 'Singapore',
    treatyFocus: 'India-Singapore DTAA, Holding Company & Capital Gains Advisory',
    deliverables:
      'Permanent Establishment (PE) risk review, cross-border SaaS/royalty withholding certificates, and FEMA ODI/FDI reporting.',
  },
];

export interface StockAnalysisPillar {
  title: string;
  metricScope: string;
  detail: string;
}

export const STOCK_ANALYSIS_PILLARS: StockAnalysisPillar[] = [
  {
    title: 'Fundamental Financial & Ratio Review',
    metricScope: 'Balance Sheet, Cash Flow & ROE/ROCE',
    detail:
      'Chartered Accountant scrutiny of audited annual reports, debt-to-equity structure, free cash flow conversion, and working capital cycles.',
  },
  {
    title: 'Valuation & Governance Red-Flag Audit',
    metricScope: 'CARO Notes, Related-Party & Contingent Checks',
    detail:
      'Deep reading of auditor qualifications, promoter pledging, related-party transactions, and intrinsic margin-of-safety multiples.',
  },
  {
    title: 'Capital Gains & Equity Tax Structuring',
    metricScope: 'STCG, LTCG, F&O Audit & Loss Harvesting',
    detail:
      'Accurate ITR-2/ITR-3 equity reporting, grandfathering & indexation computation, intraday/F&O turnover audits, and tax-loss harvesting.',
  },
];

export interface PracticeMetric {
  value: string;
  label: string;
  detail: string;
}

export const PRACTICE_METRICS: PracticeMetric[] = [
  {
    value: '10+ Years',
    label: 'Chartered Practice',
    detail: 'Dedicated ICAI practice serving PSUs, corporates & global clients',
  },
  {
    value: '100+ Projects',
    label: 'Assignments Delivered',
    detail: 'PSU audits, government company consultancy & statutory engagements',
  },
  {
    value: '3 Offices + Online',
    label: 'In-Person & PAN-India',
    detail: 'Physical chambers in Faridabad, Delhi & Gaya plus nationwide digital desk',
  },
  {
    value: '4 Global Hubs',
    label: 'International Tax & Equity',
    detail: 'Cross-border tax across UAE, UK, USA & Singapore plus stock analysis',
  },
];

export interface LeadershipHighlight {
  title: string;
  subtitle: string;
  summary: string;
}

export const PRACTICE_PILLARS: LeadershipHighlight[] = [
  {
    title: 'CA Raushan Bhardwaj',
    subtitle: 'Founder & Managing Partner · 10+ Years Experience',
    summary:
      'Leads PSU audits, government consultancy, international taxation (UAE, UK, USA, Singapore), fundamental stock analysis, and strategic budgeting.',
  },
  {
    title: 'PSU & Government Mandate Expertise',
    subtitle: 'Public Sector & Authority Assignments',
    summary:
      'Extensive track record across statutory audits, internal audits, voucher verification, accrual accounting transitions, and grant utilization audits.',
  },
  {
    title: 'Visit Our Chambers or Connect Online',
    subtitle: 'Faridabad · Delhi · Gaya · Global Digital Desk',
    summary:
      'Meet us in person at Faridabad (Sec 91), Pitampura (Delhi), or Konch (Gaya, Bihar)—or collaborate online from anywhere in India, UAE, UK, USA, or Singapore.',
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
  },
  {
    index: '06',
    title: 'Tax Scrutiny & Compliance',
    turnaround: '24-Hour Digital Triage',
    summary:
      'Timely representation for Income Tax Faceless Assessments, GST DRC-01 notices, ROC filings, and statutory rectifications.',
    deliverables: [
      'Sec 143(2) & 148A notice reply drafting',
      'GST mismatch & demand notice submissions',
      'ROC annual filings (AOC-4, MGT-7) & compliance',
    ],
  },
  {
    index: '07',
    title: 'International Taxation (UAE, UK, USA, Singapore)',
    turnaround: 'Cross-Border & DTAA Desk',
    summary:
      'Cross-border tax structuring, DTAA relief, NRI/expat taxation, Form 15CA/15CB, and global compliance covering UAE, UK, USA, and Singapore.',
    deliverables: [
      'India DTAA & residency advisory (UAE, UK, USA, Singapore)',
      'Form 15CA/15CB, Form 67 & NRI remittance compliance',
      'Schedule FA foreign asset, RSU & FEMA reporting',
    ],
  },
  {
    index: '08',
    title: 'Stock & Equity Analysis',
    turnaround: 'Fundamental & Tax Review',
    summary:
      'CA-led fundamental stock analysis, financial statement quality checks, valuation review, and capital gains/F&O tax structuring for equity portfolios.',
    deliverables: [
      'Listed company balance sheet, cash flow & ratio analysis',
      'Auditor note, promoter & governance red-flag screening',
      'STCG, LTCG & F&O portfolio tax optimization',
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
    states: 'Faridabad & Pitampura (Delhi NCR) Offices + UP, Haryana, Punjab, Rajasthan',
    mode: 'In-Person & Online',
    mandateFocus: 'Central PSU Audits, Govt Authorities, Tax & Equity Advisory',
  },
  {
    zone: 'East & North-East',
    states: 'Konch (Gaya, Bihar) Office + Jharkhand, West Bengal, Odisha, Assam',
    mode: 'In-Person & Online',
    mandateFocus: 'State Govt Undertakings, Infrastructure & Grant Audits',
  },
  {
    zone: 'West & South India',
    states: 'Maharashtra, Gujarat, Karnataka, Tamil Nadu, Telangana, Kerala',
    mode: 'Online & Portal Desk',
    mandateFocus: 'Corporate Finance, GST Reconciliation, Stock & Tax Retainers',
  },
  {
    zone: 'International Desk',
    states: 'UAE (Dubai/Abu Dhabi), United Kingdom, United States, Singapore',
    mode: 'Global Online Desk',
    mandateFocus: 'DTAA Structuring, NRI Taxation, Form 15CA/15CB & FEMA',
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
    location: 'Delhi NCR, Bihar & PAN-India Audits',
    title: 'Statutory & Internal Audit of Multi-Unit PSU Operations & Grant Compliance',
    outcomeMetric: '35+ PSU & Govt Authority Audits Completed',
    challenge:
      'Complex multi-unit expenditure ledgers, unadjusted advances, and pending audit paras across regional depots risked delayed statutory closure.',
    resolution:
      'Executed structured digital and on-site voucher audits, reconciled inter-unit balances, and delivered clean compliance working papers ahead of board deadlines.',
    image: FIRM_IMAGES.portfolioManufacturing,
    imageAlt: 'Industrial public sector facility audited by Kumar Raushan & Co.',
  },
  {
    id: 'govt-accounting-consultancy',
    sector: 'Finance & Budgeting',
    clientType: 'Government Company & Urban Authority',
    location: 'Hybrid Office & Remote Advisory',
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
    clientType: 'Multi-State & Cross-Border Enterprises',
    location: 'India · UAE · UK · USA · Singapore',
    title: 'Cross-Border Taxation, Equity Analysis & Corporate Tax Compliance',
    outcomeMetric: '65+ Corporate, NRI & Portfolio Retainers Served',
    challenge:
      'Businesses and NRIs operating across India, UAE, UK, USA, and Singapore faced DTAA credit mismatches, multi-state GST gaps, and equity capital gains confusion.',
    resolution:
      'Centralized monthly bookkeeping, issued Form 15CA/15CB & Form 67 DTAA filings, and structured fundamental equity portfolio tax reporting.',
    image: FIRM_IMAGES.portfolioTrade,
    imageAlt: 'National and cross-border trade hub representing international tax and corporate services.',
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
    city: 'Gaya & Patna · Hybrid Mandate',
    mandate: 'PSU Accounting Consultancy & Audit',
    quote:
      'Kumar Raushan & Co. brought clear discipline to our backlog of un-reconciled contractor advances and fixed asset schedules. Combining portal document exchange with structured reviews closed our statutory observations smoothly.',
    impact: '3 years of ledger schedules reconciled on schedule',
  },
  {
    id: 't2',
    name: 'Shalini Verma',
    role: 'Accounts Officer',
    organization: 'Regional Urban Development Authority',
    city: 'New Delhi (Pitampura) · Hybrid Mandate',
    mandate: 'Budgeting & Utilization Certification',
    quote:
      'Transitioning our authority’s grant tracking and annual budgeting into structured monthly variance reports saved weeks during review meetings. Both in-person NCR reviews and WhatsApp/portal follow-ups were dependable.',
    impact: '100% timely utilization & budget compliance',
  },
  {
    id: 't3',
    name: 'Anirudh Kulkarni',
    role: 'Director',
    organization: 'Kulkarni Industrial Logistics Pvt. Ltd.',
    city: 'Faridabad & Online Retainer',
    mandate: 'Tax, Accounting & Bookkeeping',
    quote:
      'Whether we meet at their NCR office or upload GST invoices and bank statements directly to the online portal, Kumar Raushan & Co. delivers weekly bookkeeping updates so we never miss a TDS or advance tax deadline.',
    impact: '36 consecutive monthly GST & TDS filings with zero penalties',
  },
  {
    id: 't4',
    name: 'Deepak Nair',
    role: 'Managing Partner',
    organization: 'Nair Precision Engineering Co.',
    city: 'Singapore & Bengaluru · Online Retainer',
    mandate: 'International Tax, Equity & Audit',
    quote:
      'CA Raushan Bhardwaj’s team managed our India–Singapore DTAA filings, Form 15CB remittances, Section 44AB audit, and corporate equity capital gains structure seamlessly online.',
    impact: 'Cross-border remittances & audit closed with zero remarks',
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
    category: 'Office Visits & Online Mode',
    question: 'Can I visit Kumar Raushan & Co. physically or work 100% online?',
    answer:
      'You can choose whichever mode suits you best. Visit us in person at our Faridabad (Sector 91, 121003), Pitampura Delhi (SSG Majesty Mall, 110034), or Konch Gaya Bihar (824207) offices—or connect 100% online via video call, phone (+91 88604 34875), WhatsApp, and our SHA-256 Client Portal.',
  },
  {
    id: 'faq-2',
    category: 'International Taxation',
    question: 'Which countries are covered under your International Taxation desk?',
    answer:
      'Our cross-border tax desk specializes in India–UAE, India–UK, India–USA, and India–Singapore Double Taxation Avoidance Agreements (DTAA), NRI residential status planning, Foreign Tax Credit (Form 67), Form 15CA/15CB repatriation certificates, Schedule FA disclosures, and FEMA compliance.',
  },
  {
    id: 'faq-3',
    category: 'Stock & Equity Analysis',
    question: 'What does your Stock & Equity Analysis service include?',
    answer:
      'We combine CA-grade fundamental analysis (audited financial statements, cash flows, ROCE/ROE, debt levels, and auditor/governance red flags) with full capital gains (STCG/LTCG), dividend, and intraday/F&O tax compliance and audit advisory.',
  },
  {
    id: 'faq-4',
    category: 'PSU & Govt Consultancy',
    question: 'Do you undertake audits and accounting consultancy for PSUs and Government Authorities?',
    answer:
      'Yes. With over 10 years of experience and 100+ completed projects, we regularly conduct statutory audits, internal audits, fixed asset verification, accrual accounting transitions, and financial consultancy for Public Sector Undertakings, government companies, and statutory authorities across India.',
  },
  {
    id: 'faq-5',
    category: 'Direct Tax & Scrutiny',
    question: 'What should I do if I receive an Income Tax notice under Section 143(2) or 148A?',
    answer:
      'Upload the notice PDF inside our Client Portal, book an online or office consultation, or flag an Urgent Query in the Live CA Desk right away. We review your AIS, Form 26AS, and return data and draft a legally structured response ahead of the statutory deadline.',
  },
  {
    id: 'faq-6',
    category: 'Client Portal Security',
    question: 'How safe is sharing financial statements and tax documents in your Client Portal?',
    answer:
      'Your portal vault is protected by verified authentication and owner-isolated database rules. Every uploaded document is fingerprinted with a browser-computed SHA-256 checksum so only you and the reviewing CA partner can access and verify your compliance records.',
  },
];
