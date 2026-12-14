import { useEffect, useState, type FormEvent } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  MessageCircle,
  Phone,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  CONSULTATION_SLOTS,
  PAN_INDIA_CITIES,
  SERVICE_TYPES,
  type ConsultationServiceType,
  type ConsultationSlot,
} from '@/src/types/firm';
import {
  FIRM_EMAIL,
  FIRM_NAME,
  FIRM_PHONE_DISPLAY,
  buildWhatsAppUrl,
} from '@/src/data/firmData';
import {
  OperationType,
  db,
  handleFirestoreError,
  signInWithGoogle,
} from '@/src/lib/firebase';

interface BookingAndContactProps {
  user: User | null;
  selectedService: ConsultationServiceType;
  onBookingCreated: () => void;
}

function getDefaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return d.toISOString().split('T')[0];
}

export function BookingAndContact({
  user,
  selectedService,
  onBookingCreated,
}: BookingAndContactProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Online / PAN-India');
  const [serviceType, setServiceType] = useState<ConsultationServiceType>(selectedService);
  const [preferredDate, setPreferredDate] = useState(getDefaultDate());
  const [preferredSlot, setPreferredSlot] = useState<ConsultationSlot>('10:00 AM IST');
  const [notes, setNotes] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState<{
    id: string;
    serviceType: ConsultationServiceType;
    preferredDate: string;
    preferredSlot: ConsultationSlot;
    city: string;
  } | null>(null);

  useEffect(() => {
    setServiceType(selectedService);
  }, [selectedService]);

  useEffect(() => {
    if (user) {
      if (!fullName && user.displayName) setFullName(user.displayName.slice(0, 100));
      if (!email && user.email) setEmail(user.email.slice(0, 120));
    }
  }, [user, fullName, email]);

  const validateForm = (): string | null => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      return 'Please enter your full name (2 to 100 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > 120) {
      return 'Please enter a valid business or personal email address.';
    }
    if (trimmedPhone.length < 7 || trimmedPhone.length > 20) {
      return 'Please enter a valid contact phone number (with STD/country code).';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
      return 'Please select a valid consultation date.';
    }
    if (notes.trim().length > 1000) {
      return 'Consultation brief must be under 1,000 characters.';
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationMsg = validateForm();
    if (validationMsg) {
      setFormError(validationMsg);
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        const result = await signInWithGoogle();
        if (result.error) {
          setFormError(result.error);
          setSubmitting(false);
          return;
        }
        activeUser = result.user;
      }

      if (!activeUser) {
        setFormError('Google authentication is required to reserve a consultation slot.');
        setSubmitting(false);
        return;
      }

      const bookingId = `bk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const path = `consultations/${bookingId}`;

      try {
        await setDoc(doc(db, 'consultations', bookingId), {
          ownerId: activeUser.uid,
          fullName: fullName.trim().slice(0, 100),
          email: email.trim().slice(0, 120),
          phone: phone.trim().slice(0, 20),
          city: city.trim().slice(0, 60),
          serviceType,
          preferredDate,
          preferredSlot,
          notes: notes.trim().slice(0, 1000),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }

      setConfirmedRef({
        id: bookingId,
        serviceType,
        preferredDate,
        preferredSlot,
        city,
      });
      setNotes('');
      onBookingCreated();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to submit booking right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappDirectUrl = buildWhatsAppUrl(
    confirmedRef
      ? `Hello ${FIRM_NAME}, I just booked online consultation Ref ${confirmedRef.id} for ${confirmedRef.serviceType} (${confirmedRef.preferredDate} at ${confirmedRef.preferredSlot}, ${confirmedRef.city}).`
      : `Hello ${FIRM_NAME}, I would like to schedule an online CA consultation.`,
  );

  return (
    <section
      id="book-consultation"
      className="py-20 lg:py-24 bg-white border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7">
            <div className="mb-8">
              <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                Schedule Online Consultation
              </p>
              <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
                Book a Tax, Audit or Finance Consultation
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-xl">
                Reserve an online session with {FIRM_NAME} for PSU audits, tax filings,
                accounting, bookkeeping, or budgeting. Confirmed bookings appear directly in your
                Client Portal.
              </p>
            </div>

            {confirmedRef ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 space-y-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#0B192C]">
                      Online Consultation Logged
                    </h3>
                    <p className="text-sm text-slate-600 mt-1">
                      Reference ID:{' '}
                      <span className="font-mono text-[#0B192C] font-medium">
                        {confirmedRef.id}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Practice Area</p>
                    <p className="font-semibold text-[#0B192C] mt-0.5">
                      {confirmedRef.serviceType}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Preferred Slot</p>
                    <p className="font-semibold text-[#0B192C] mt-0.5 tabular-nums">
                      {confirmedRef.preferredDate} · {confirmedRef.preferredSlot}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Location / Mode</p>
                    <p className="font-semibold text-[#0B192C] mt-0.5">{confirmedRef.city}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href="#portal"
                    className="px-5 py-2.5 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] transition-colors whitespace-nowrap"
                  >
                    Upload Supporting Docs in Portal
                  </a>
                  <a
                    href={whatsappDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-[#0B192C] text-sm font-semibold hover:border-[#C59B27] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-[#9F7512]" />
                    Share Ref on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setConfirmedRef(null)}
                    className="text-sm font-medium text-slate-600 hover:text-[#0B192C] px-3 py-2 cursor-pointer"
                  >
                    Book Another Slot
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="bg-slate-50 border border-slate-200 rounded-xl p-6 lg:p-8 space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="bk-name"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Full Name / Authorized Official
                    </label>
                    <input
                      id="bk-name"
                      type="text"
                      required
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Rajesh Kumar"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bk-email"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Email Address
                    </label>
                    <input
                      id="bk-email"
                      type="email"
                      required
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@organization.in"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bk-phone"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Phone / WhatsApp Number
                    </label>
                    <input
                      id="bk-phone"
                      type="tel"
                      required
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 88604 34875"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bk-city"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      State / Location (Online Delivery)
                    </label>
                    <select
                      id="bk-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0B192C]"
                    >
                      {PAN_INDIA_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="bk-service"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Service Category
                    </label>
                    <select
                      id="bk-service"
                      value={serviceType}
                      onChange={(e) =>
                        setServiceType(e.target.value as ConsultationServiceType)
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0B192C]"
                    >
                      {SERVICE_TYPES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="bk-date"
                        className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                      >
                        Preferred Date
                      </label>
                      <input
                        id="bk-date"
                        type="date"
                        required
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-[#0B192C]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="bk-slot"
                        className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                      >
                        Time Slot
                      </label>
                      <select
                        id="bk-slot"
                        value={preferredSlot}
                        onChange={(e) => setPreferredSlot(e.target.value as ConsultationSlot)}
                        className="w-full px-2.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-[#0B192C]"
                      >
                        {CONSULTATION_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="bk-notes"
                    className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                  >
                    Project / Consultation Brief (Optional)
                  </label>
                  <textarea
                    id="bk-notes"
                    rows={3}
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mention PSU/authority audit scope, tax assessment year, bookkeeping volume, or budgeting timeline..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {formError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <CalendarCheck className="w-4 h-4 text-[#D9B44A]" />
                    {submitting
                      ? 'Confirming Slot...'
                      : user
                        ? 'Confirm Online Consultation'
                        : 'Verify with Google & Confirm Slot'}
                  </button>

                  <span className="text-xs text-slate-500">
                    {user
                      ? `Booking as ${user.email}`
                      : 'Google sign-in verifies your email for portal tracking'}
                  </span>
                </div>
              </form>
            )}
          </div>

          <aside id="contact" className="lg:col-span-5 space-y-6">
            <div className="bg-[#0B192C] text-white rounded-xl border border-[#1D3557] p-7 lg:p-8">
              <p className="text-xs font-semibold tracking-wider text-[#D9B44A] mb-2">
                Contact · Online CA Desk
              </p>
              <h3 className="font-display text-2xl font-bold text-white mb-4">
                {FIRM_NAME} — PAN-India Online Practice
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed mb-6">
                We operate exclusively in online mode without a physical walk-in office—delivering
                prompt consultations, audits, and compliance support nationwide via phone, email,
                WhatsApp, and our Client Portal.
              </p>

              <div className="space-y-4 text-sm border-t border-[#1D3557] pt-5">
                <div className="flex items-start gap-3">
                  <Globe className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-white">Work Mode: 100% Online</p>
                    <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      Services available across all states &amp; UTs in India via secure video,
                      portal &amp; remote audit workflows
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-white tabular-nums">{FIRM_PHONE_DISPLAY}</p>
                    <p className="text-slate-300 text-xs mt-0.5">
                      Direct Phone &amp; WhatsApp Desk · Mon–Sat, 09:30 AM – 07:00 PM IST
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-white break-all">{FIRM_EMAIL}</p>
                    <p className="text-slate-300 text-xs mt-0.5">
                      PSU Tenders, Consultancy Proposals, Audit &amp; Tax Inquiries
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-white">Urgent Scrutiny SLA: 24 Hours</p>
                    <p className="text-slate-300 text-xs mt-0.5">
                      Rapid digital turnaround for tax notices, GST reconciliations &amp; deadlines
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-7 pt-5 border-t border-[#1D3557]">
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#C59B27] text-[#07111E] text-sm font-bold hover:bg-[#D9B44A] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp ({FIRM_PHONE_DISPLAY})
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
