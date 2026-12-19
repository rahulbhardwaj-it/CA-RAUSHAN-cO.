import { useMemo, useState } from 'react';
import { ArrowRight, Calculator, MessageCircle, RotateCcw } from 'lucide-react';
import { FIRM_NAME, buildWhatsAppUrl } from '@/src/data/firmData';

type AgeGroup = 'below60' | 'senior' | 'superSenior';
type TaxPayerType = 'salaried' | 'business';
type AssessmentYearOption = 'AY 2026-27 (FY 2025-26)' | 'AY 2027-28 (FY 2026-27)';

interface SlabBreakdownRow {
  slab: string;
  rate: string;
  taxableAmount: number;
  tax: number;
}

interface RegimeResult {
  grossIncome: number;
  standardDeduction: number;
  chapter6Deductions: number;
  taxableIncome: number;
  slabTax: number;
  rebate87A: number;
  marginalRelief: number;
  taxAfterRebate: number;
  surcharge: number;
  cess: number;
  totalTax: number;
  effectiveRate: number;
  slabs: SlabBreakdownRow[];
}

interface TaxCalculatorProps {
  onBookTaxReview: (summaryNote: string) => void;
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

function computeSurchargeRate(taxableIncome: number, isNewRegime: boolean): number {
  if (taxableIncome > 50_000_000) return isNewRegime ? 0.25 : 0.37;
  if (taxableIncome > 20_000_000) return 0.25;
  if (taxableIncome > 10_000_000) return 0.15;
  if (taxableIncome > 5_000_000) return 0.1;
  return 0;
}

function calculateNewRegime(
  grossIncome: number,
  taxpayerType: TaxPayerType,
  employerNps80CCD2: number,
): RegimeResult {
  const standardDeduction =
    taxpayerType === 'salaried' ? Math.min(75_000, grossIncome) : 0;
  const npsDeduction = Math.min(employerNps80CCD2, Math.max(0, grossIncome - standardDeduction));
  const chapter6Deductions = npsDeduction;
  const taxableIncome = Math.max(0, grossIncome - standardDeduction - chapter6Deductions);

  const slabDefs = [
    { label: 'Up to ₹4,00,000', min: 0, max: 400_000, rate: 0 },
    { label: '₹4,00,001 – ₹8,00,000', min: 400_000, max: 800_000, rate: 0.05 },
    { label: '₹8,00,001 – ₹12,00,000', min: 800_000, max: 1_200_000, rate: 0.1 },
    { label: '₹12,00,001 – ₹16,00,000', min: 1_200_000, max: 1_600_000, rate: 0.15 },
    { label: '₹16,00,001 – ₹20,00,000', min: 1_600_000, max: 2_000_000, rate: 0.2 },
    { label: '₹20,00,001 – ₹24,00,000', min: 2_000_000, max: 2_400_000, rate: 0.25 },
    { label: 'Above ₹24,00,000', min: 2_400_000, max: Infinity, rate: 0.3 },
  ];

  let slabTax = 0;
  const slabs: SlabBreakdownRow[] = slabDefs.map((s) => {
    const taxableAmount = Math.max(0, Math.min(taxableIncome, s.max) - s.min);
    const tax = taxableAmount * s.rate;
    slabTax += tax;
    return {
      slab: s.label,
      rate: `${Math.round(s.rate * 100)}%`,
      taxableAmount,
      tax,
    };
  });

  // Sec 87A rebate up to ₹60,000 for resident individuals with taxable income <= ₹12,00,000
  let rebate87A = 0;
  let marginalRelief = 0;
  if (taxableIncome <= 1_200_000) {
    rebate87A = Math.min(slabTax, 60_000);
  } else {
    const excessOver12L = taxableIncome - 1_200_000;
    if (slabTax > excessOver12L) {
      marginalRelief = slabTax - excessOver12L;
    }
  }

  const taxAfterRebate = Math.max(0, slabTax - rebate87A - marginalRelief);
  const surchargeRate = computeSurchargeRate(taxableIncome, true);
  const surcharge = taxAfterRebate * surchargeRate;
  const cess = (taxAfterRebate + surcharge) * 0.04;
  const totalTax = Math.round(taxAfterRebate + surcharge + cess);
  const effectiveRate = grossIncome > 0 ? (totalTax / grossIncome) * 100 : 0;

  return {
    grossIncome,
    standardDeduction,
    chapter6Deductions,
    taxableIncome,
    slabTax,
    rebate87A,
    marginalRelief,
    taxAfterRebate,
    surcharge,
    cess,
    totalTax,
    effectiveRate,
    slabs,
  };
}

function calculateOldRegime(
  grossIncome: number,
  taxpayerType: TaxPayerType,
  ageGroup: AgeGroup,
  sec80C: number,
  sec80D: number,
  hraAndHomeLoan: number,
  other80CCD: number,
): RegimeResult {
  const standardDeduction =
    taxpayerType === 'salaried' ? Math.min(50_000, grossIncome) : 0;
  const capped80C = Math.min(150_000, Math.max(0, sec80C));
  const capped80D = Math.min(100_000, Math.max(0, sec80D));
  const cappedHraLoan = Math.max(0, hraAndHomeLoan);
  const cappedOther = Math.max(0, other80CCD);

  const rawDeductions = capped80C + capped80D + cappedHraLoan + cappedOther;
  const chapter6Deductions = Math.min(
    rawDeductions,
    Math.max(0, grossIncome - standardDeduction),
  );
  const taxableIncome = Math.max(0, grossIncome - standardDeduction - chapter6Deductions);

  const basicExemption =
    ageGroup === 'superSenior' ? 500_000 : ageGroup === 'senior' ? 300_000 : 250_000;

  const slabDefs =
    ageGroup === 'superSenior'
      ? [
          { label: 'Up to ₹5,00,000', min: 0, max: 500_000, rate: 0 },
          { label: '₹5,00,001 – ₹10,00,000', min: 500_000, max: 1_000_000, rate: 0.2 },
          { label: 'Above ₹10,00,000', min: 1_000_000, max: Infinity, rate: 0.3 },
        ]
      : [
          {
            label: `Up to ${formatINR(basicExemption)}`,
            min: 0,
            max: basicExemption,
            rate: 0,
          },
          {
            label: `${formatINR(basicExemption + 1)} – ₹5,00,000`,
            min: basicExemption,
            max: 500_000,
            rate: 0.05,
          },
          { label: '₹5,00,001 – ₹10,00,000', min: 500_000, max: 1_000_000, rate: 0.2 },
          { label: 'Above ₹10,00,000', min: 1_000_000, max: Infinity, rate: 0.3 },
        ];

  let slabTax = 0;
  const slabs: SlabBreakdownRow[] = slabDefs.map((s) => {
    const taxableAmount = Math.max(0, Math.min(taxableIncome, s.max) - s.min);
    const tax = taxableAmount * s.rate;
    slabTax += tax;
    return {
      slab: s.label,
      rate: `${Math.round(s.rate * 100)}%`,
      taxableAmount,
      tax,
    };
  });

  const rebate87A = taxableIncome <= 500_000 ? Math.min(slabTax, 12_500) : 0;
  const taxAfterRebate = Math.max(0, slabTax - rebate87A);
  const surchargeRate = computeSurchargeRate(taxableIncome, false);
  const surcharge = taxAfterRebate * surchargeRate;
  const cess = (taxAfterRebate + surcharge) * 0.04;
  const totalTax = Math.round(taxAfterRebate + surcharge + cess);
  const effectiveRate = grossIncome > 0 ? (totalTax / grossIncome) * 100 : 0;

  return {
    grossIncome,
    standardDeduction,
    chapter6Deductions,
    taxableIncome,
    slabTax,
    rebate87A,
    marginalRelief: 0,
    taxAfterRebate,
    surcharge,
    cess,
    totalTax,
    effectiveRate,
    slabs,
  };
}

export function TaxCalculator({ onBookTaxReview }: TaxCalculatorProps) {
  const [assessmentYear, setAssessmentYear] =
    useState<AssessmentYearOption>('AY 2026-27 (FY 2025-26)');
  const [taxpayerType, setTaxpayerType] = useState<TaxPayerType>('salaried');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('below60');

  const [grossIncomeInput, setGrossIncomeInput] = useState('1800000');
  const [sec80CInput, setSec80CInput] = useState('150000');
  const [sec80DInput, setSec80DInput] = useState('25000');
  const [hraLoanInput, setHraLoanInput] = useState('180000');
  const [otherDeductionInput, setOtherDeductionInput] = useState('50000');
  const [employerNpsInput, setEmployerNpsInput] = useState('0');
  const [showSlabs, setShowSlabs] = useState(false);

  const parseNum = (val: string) => {
    const parsed = Number(val.replace(/[^0-9.]/g, ''));
    return Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, 500_000_000) : 0;
  };

  const grossIncome = parseNum(grossIncomeInput);
  const sec80C = parseNum(sec80CInput);
  const sec80D = parseNum(sec80DInput);
  const hraLoan = parseNum(hraLoanInput);
  const otherDed = parseNum(otherDeductionInput);
  const employerNps = parseNum(employerNpsInput);

  const { newRegime, oldRegime, savings, recommended } = useMemo(() => {
    const nr = calculateNewRegime(grossIncome, taxpayerType, employerNps);
    const or = calculateOldRegime(
      grossIncome,
      taxpayerType,
      ageGroup,
      sec80C,
      sec80D,
      hraLoan,
      otherDed,
    );
    const diff = or.totalTax - nr.totalTax;
    const rec: 'new' | 'old' | 'equal' =
      diff > 0 ? 'new' : diff < 0 ? 'old' : 'equal';
    return {
      newRegime: nr,
      oldRegime: or,
      savings: Math.abs(diff),
      recommended: rec,
    };
  }, [
    grossIncome,
    taxpayerType,
    ageGroup,
    sec80C,
    sec80D,
    hraLoan,
    otherDed,
    employerNps,
  ]);

  const handleReset = () => {
    setGrossIncomeInput('1800000');
    setSec80CInput('150000');
    setSec80DInput('25000');
    setHraLoanInput('180000');
    setOtherDeductionInput('50000');
    setEmployerNpsInput('0');
    setTaxpayerType('salaried');
    setAgeGroup('below60');
  };

  const summaryMessage = `Tax Estimate (${assessmentYear}): Gross Income ${formatINR(grossIncome)} | New Regime Tax: ${formatINR(newRegime.totalTax)} | Old Regime Tax: ${formatINR(oldRegime.totalTax)} | Better Option: ${recommended === 'equal' ? 'Tie' : recommended === 'new' ? `New Regime (Saves ${formatINR(savings)})` : `Old Regime (Saves ${formatINR(savings)})`}`;

  return (
    <section
      id="tax-calculator"
      className="py-16 lg:py-20 bg-white border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
              Interactive Tax Planner · Old vs New Regime
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
              Income Tax Liability Estimator
            </h1>
          </div>
          <p className="text-sm text-slate-600 max-w-md leading-relaxed">
            Compare estimated Indian Income Tax under Section 115BAC (New Regime) and Old Regime
            slabs including Standard Deduction, Section 87A rebate, surcharge, and 4% cess.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#9F7512]" />
                <h3 className="font-display text-lg font-bold text-[#0B192C]">
                  Income &amp; Deduction Inputs
                </h3>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#0B192C] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="calc-ay"
                  className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                >
                  Assessment Year
                </label>
                <select
                  id="calc-ay"
                  value={assessmentYear}
                  onChange={(e) =>
                    setAssessmentYear(e.target.value as AssessmentYearOption)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900 tabular-nums focus:outline-none focus:border-[#0B192C]"
                >
                  <option value="AY 2026-27 (FY 2025-26)">AY 2026-27 (FY 2025-26)</option>
                  <option value="AY 2027-28 (FY 2026-27)">AY 2027-28 (FY 2026-27)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="calc-age"
                  className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                >
                  Taxpayer Age Group
                </label>
                <select
                  id="calc-age"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:border-[#0B192C]"
                >
                  <option value="below60">Below 60 Years</option>
                  <option value="senior">Senior Citizen (60–80)</option>
                  <option value="superSenior">Super Senior (80+)</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Income Profile (Standard Deduction Eligibility)
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setTaxpayerType('salaried')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    taxpayerType === 'salaried'
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  Salaried / Pensioner
                </button>
                <button
                  type="button"
                  onClick={() => setTaxpayerType('business')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    taxpayerType === 'business'
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  Business / Professional
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="calc-gross"
                  className="text-xs font-semibold text-[#0B192C]"
                >
                  Gross Annual Income (₹)
                </label>
                <span className="text-xs font-mono text-[#9F7512] tabular-nums">
                  {formatINR(grossIncome)}
                </span>
              </div>
              <input
                id="calc-gross"
                type="number"
                min={0}
                step={25000}
                value={grossIncomeInput}
                onChange={(e) => setGrossIncomeInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#0B192C]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[
                  { label: '₹10L', val: '1000000' },
                  { label: '₹15L', val: '1500000' },
                  { label: '₹24L', val: '2400000' },
                  { label: '₹50L', val: '5000000' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setGrossIncomeInput(preset.val)}
                    className={`px-2.5 py-1 rounded border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                      grossIncomeInput === preset.val
                        ? 'bg-[#0B192C] text-white border-[#0B192C]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-[#C59B27]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-[#0B192C]">
                Old Regime Exemptions &amp; Deductions (₹)
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="calc-80c"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Sec 80C (max ₹1,50,000)
                  </label>
                  <input
                    id="calc-80c"
                    type="number"
                    min={0}
                    max={150000}
                    value={sec80CInput}
                    onChange={(e) => setSec80CInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="calc-80d"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Sec 80D Health (max ₹1,00,000)
                  </label>
                  <input
                    id="calc-80d"
                    type="number"
                    min={0}
                    max={100000}
                    value={sec80DInput}
                    onChange={(e) => setSec80DInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="calc-hra"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    HRA / Home Loan Sec 24(b)
                  </label>
                  <input
                    id="calc-hra"
                    type="number"
                    min={0}
                    value={hraLoanInput}
                    onChange={(e) => setHraLoanInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="calc-other"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    NPS 80CCD(1B) / 80G / Other
                  </label>
                  <input
                    id="calc-other"
                    type="number"
                    min={0}
                    value={otherDeductionInput}
                    onChange={(e) => setOtherDeductionInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="calc-nps2"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Employer NPS Sec 80CCD(2) — Allowed in New Regime
                </label>
                <input
                  id="calc-nps2"
                  type="number"
                  min={0}
                  value={employerNpsInput}
                  onChange={(e) => setEmployerNpsInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#0B192C] text-white rounded-xl border border-[#1D3557] p-6 lg:p-7">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-[#1D3557]">
                <div>
                  <p className="text-xs font-medium text-[#D9B44A]">{assessmentYear}</p>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                    {recommended === 'equal'
                      ? 'Both Regimes Result in Equal Tax'
                      : recommended === 'new'
                        ? `New Tax Regime Saves ${formatINR(savings)}`
                        : `Old Tax Regime Saves ${formatINR(savings)}`}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSlabs((prev) => !prev)}
                  className="px-3.5 py-2 rounded-lg border border-[#2C4A75] text-xs font-semibold text-slate-200 hover:border-[#D9B44A] hover:text-[#D9B44A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {showSlabs ? 'Hide Slab Breakdown' : 'View Slab Breakdown'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div
                  className={`rounded-xl p-5 border ${
                    recommended === 'new'
                      ? 'bg-[#132642] border-[#C59B27]'
                      : 'bg-[#07111E]/60 border-[#1D3557]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-display text-lg font-bold text-white">
                      New Regime (Sec 115BAC)
                    </span>
                    {recommended === 'new' && (
                      <span className="text-xs font-semibold text-[#D9B44A]">Lower Tax</span>
                    )}
                  </div>
                  <p className="font-display text-3xl font-bold text-white tabular-nums">
                    {formatINR(newRegime.totalTax)}
                  </p>
                  <p className="text-xs text-slate-300 mt-1 tabular-nums">
                    Effective Rate: {newRegime.effectiveRate.toFixed(1)}%
                  </p>

                  <dl className="mt-4 pt-4 border-t border-[#223B61] space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Standard Deduction</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(newRegime.standardDeduction)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Net Taxable Income</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(newRegime.taxableIncome)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Slab Tax (pre-rebate)</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(newRegime.slabTax)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Sec 87A Rebate / Relief</dt>
                      <dd className="font-mono tabular-nums text-[#D9B44A]">
                        -{formatINR(newRegime.rebate87A + newRegime.marginalRelief)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Surcharge + 4% Cess</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(newRegime.surcharge + newRegime.cess)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div
                  className={`rounded-xl p-5 border ${
                    recommended === 'old'
                      ? 'bg-[#132642] border-[#C59B27]'
                      : 'bg-[#07111E]/60 border-[#1D3557]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-display text-lg font-bold text-white">
                      Old Tax Regime
                    </span>
                    {recommended === 'old' && (
                      <span className="text-xs font-semibold text-[#D9B44A]">Lower Tax</span>
                    )}
                  </div>
                  <p className="font-display text-3xl font-bold text-white tabular-nums">
                    {formatINR(oldRegime.totalTax)}
                  </p>
                  <p className="text-xs text-slate-300 mt-1 tabular-nums">
                    Effective Rate: {oldRegime.effectiveRate.toFixed(1)}%
                  </p>

                  <dl className="mt-4 pt-4 border-t border-[#223B61] space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Std + Ch. VI-A Deductions</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(
                          oldRegime.standardDeduction + oldRegime.chapter6Deductions,
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Net Taxable Income</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(oldRegime.taxableIncome)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Slab Tax (pre-rebate)</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(oldRegime.slabTax)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Sec 87A Rebate</dt>
                      <dd className="font-mono tabular-nums text-[#D9B44A]">
                        -{formatINR(oldRegime.rebate87A)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-300">Surcharge + 4% Cess</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatINR(oldRegime.surcharge + oldRegime.cess)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[#1D3557] flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onBookTaxReview(summaryMessage)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Book CA Review for This Estimate
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href={buildWhatsAppUrl(
                    `Hello ${FIRM_NAME}, here is my ${summaryMessage}. Please advise on tax optimization.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#D9B44A] hover:underline whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  Discuss Estimate on WhatsApp
                </a>
              </div>
            </div>

            {showSlabs && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 border border-slate-200 rounded-xl p-6">
                <div>
                  <h4 className="font-display text-base font-bold text-[#0B192C] mb-3">
                    New Regime Slab Breakdown
                  </h4>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-left">
                        <th className="py-1.5 font-medium">Slab</th>
                        <th className="py-1.5 font-medium">Rate</th>
                        <th className="py-1.5 font-medium text-right">Tax</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {newRegime.slabs.map((row) => (
                        <tr key={row.slab}>
                          <td className="py-1.5 text-slate-700">{row.slab}</td>
                          <td className="py-1.5 font-mono tabular-nums text-slate-600">
                            {row.rate}
                          </td>
                          <td className="py-1.5 font-mono tabular-nums text-right text-[#0B192C] font-medium">
                            {formatINR(row.tax)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h4 className="font-display text-base font-bold text-[#0B192C] mb-3">
                    Old Regime Slab Breakdown
                  </h4>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-left">
                        <th className="py-1.5 font-medium">Slab</th>
                        <th className="py-1.5 font-medium">Rate</th>
                        <th className="py-1.5 font-medium text-right">Tax</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {oldRegime.slabs.map((row) => (
                        <tr key={row.slab}>
                          <td className="py-1.5 text-slate-700">{row.slab}</td>
                          <td className="py-1.5 font-mono tabular-nums text-slate-600">
                            {row.rate}
                          </td>
                          <td className="py-1.5 font-mono tabular-nums text-right text-[#0B192C] font-medium">
                            {formatINR(row.tax)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">
              Note: Calculations reflect standard resident individual slab rules and Section 87A
              rebates for illustrative tax planning. Special-rate capital gains (Sec 111A/112A),
              advance tax interest (Sec 234B/C), or business presumptive schemes (Sec 44AD/ADA)
              are evaluated during consultation.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
