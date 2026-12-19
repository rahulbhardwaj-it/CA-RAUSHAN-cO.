import { useEffect, useState, type FormEvent } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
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
  OFFICE_LOCATIONS,
  buildWhatsAppUrl,
} from '@/src/data/firmData';
import {
  OperationType,
  db,
  handleFirestoreError,
  signInWithGoogle,
} from '@/src/lib/firebase';
import { dispatchAdminNotification } from '@/src/lib/notifications';

interface BookingAndContactProps {
  user: User | null;
  selectedService: ConsultationServiceType;
  selectedCity?: string;
  prefillNotes?: string;
  onBookingCreated: () => void;
  onOpenPortal: () => void;
}

function getDefaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return d.toISOString().split('T')[0];
}

export function BookingAndContact({
  user,
  selectedService,
  selectedCity,
  prefillNotes,
  onBookingCreated,
  onOpenPortal,
}: BookingAndContactProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(selectedCity || 'Online / Video (PAN-India)');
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
    if (selectedCity) {
      setCity(selectedCity);
    }
  }, [selectedCity]);

  useEffect(() => {
    if (prefillNotes) {
      setNotes(prefillNotes.slice(0, 1000));
    }
  }, [prefillNotes]);

  useEffect(() => {
    if (user) {
      if (!fullName && user.displayName) setFullName(user.displayName.slice(0, 100));
      if (!email && user.email) setEmail(user.email.slice(0, 120));
    }
  }, [user, fullName, email]);

  const isPhysicalVisit = city.startsWith('In-Person:');
  const matchedOffice = OFFICE_LOCATIONS.find((o) => o.bookingLabel === city) || null;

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
        setFormError(
          'Authentication is required to reserve a consultation slot. Use Google sign-in or sign in via Email & Password in the Portal.',
        );
        setSubmitting(false);
        return;
      }

      if (!activeUser.emailVerified) {
        setFormError(
          `Please verify ${activeUser.email} in the Portal before confirming your booking.`,
        );
        setSubmitting(false);
        return;
      }

      const bookingId = `bk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const path = `consultations/${bookingId}`;

      const cleanName = fullName.trim().slice(0, 100);
      const cleanEmail = email.trim().slice(0, 120);
      const cleanPhone = phone.trim().slice(0, 20);
      const cleanCity = city.trim().slice(0, 60);
      const cleanNotes = notes.trim().slice(0, 1000);

      try {
        await setDoc(doc(db, 'consultations', bookingId), {
          ownerId: activeUser.uid,
          fullName: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          city: cleanCity,
          serviceType,
          preferredDate,
          preferredSlot,
          notes: cleanNotes,
          status: 'pending',
          assignedAgentEmail: '',
          assignedAgentName: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }

      void dispatchAdminNotification({
        eventType: 'consultation_booked',
        actorName: cleanName,
        actorEmail: cleanEmail,
        actorPhone: cleanPhone,
        summary: `${serviceType} booked for ${preferredDate} (${preferredSlot}) — ${cleanCity}`,
        details: {
          'Booking Ref': bookingId,
          'Service Category': serviceType,
          'Preferred Date': preferredDate,
          'Time Slot': preferredSlot,
          'Location / Mode': cleanCity,
          'Consultation Brief': cleanNotes || 'None provided',
        },
      });

      setConfirmedRef({
        id: bookingId,
        serviceType,
        preferredDate,
        preferredSlot,
        city: cleanCity,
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
      ? `Hello ${FIRM_NAME}, I just booked consultation Ref ${confirmedRef.id} for ${confirmedRef.serviceType} (${confirmedRef.preferredDate} at ${confirmedRef.preferredSlot}, ${confirmedRef.city}).`
      : `Hello ${FIRM_NAME}, I would like to schedule a consultation (online or at your Faridabad, Delhi, or Gaya office).`,
  );

  return (
    <section
      id="book-consultation"
      className="py-16 lg:py-20 bg-white border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7">
            <div className="mb-8">
              <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
                Schedule Office Visit or Online Consultation
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
                Book an Audit, International Tax or Stock Analysis Session
              </h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-xl">
                Meet us in person at Faridabad (Sector 91), Delhi (Pitampura), or Gaya (Konch,
                Bihar)—or connect online across India, UAE, UK, USA, and Singapore.
              </p>
            </div>

            {confirmedRef ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 space-y-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0B192C]">
                      Consultation Request Logged
                    </h2>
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
                  <button
                    type="button"
                    onClick={onOpenPortal}
                    className="px-5 py-2.5 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Upload Supporting Docs in Portal
                  </button>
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
                <div>
                  <span className="block text-xs font-semibold text-[#0B192C] mb-2">
                    Consultation Mode
                  </span>
                  <div
                    role="group"
                    aria-label="Choose online or physical office visit"
                    className="grid grid-cols-2 gap-1 p-1 bg-white border border-slate-200 rounded-lg"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isPhysicalVisit) setCity('Online / Video (PAN-India)');
                      }}
                      className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        !isPhysicalVisit
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      Connect Online (Video / Portal)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPhysicalVisit) setCity(OFFICE_LOCATIONS[0].bookingLabel);
                      }}
                      className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        isPhysicalVisit
                          ? 'bg-[#C59B27] text-[#07111E]'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      Visit Physical Office
                    </button>
                  </div>

                  {isPhysicalVisit && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {OFFICE_LOCATIONS.map((office) => (
                        <button
                          key={office.id}
                          type="button"
                          onClick={() => setCity(office.bookingLabel)}
                          className={`text-left p-3 rounded-lg border text-xs transition-colors cursor-pointer ${
                            city === office.bookingLabel
                              ? 'bg-[#0B192C] text-white border-[#0B192C]'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#C59B27]'
                          }`}
                        >
                          <p className="font-semibold">{office.cityTitle}</p>
                          <p
                            className={`text-[11px] mt-0.5 tabular-nums ${
                              city === office.bookingLabel ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {office.region}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedOffice && (
                    <p className="mt-2.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 tabular-nums">
                      <strong className="text-[#0B192C]">Selected Office Address:</strong>{' '}
                      {matchedOffice.address}
                    </p>
                  )}
                </div>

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
                      Office Visit / Region / Country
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
                    placeholder="Mention international tax country (UAE, UK, USA, Singapore), stock portfolio query, PSU audit scope, or office visit details..."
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
                      : user?.emailVerified
                        ? 'Confirm Consultation Slot'
                        : 'Sign In with Google & Confirm'}
                  </button>

                  <span className="text-xs text-slate-500">
                    {user?.emailVerified ? (
                      `Booking as ${user.email}`
                    ) : (
                      <>
                        Using Zoho or another email?{' '}
                        <button
                          type="button"
                          onClick={onOpenPortal}
                          className="font-semibold text-[#9F7512] hover:underline cursor-pointer"
                        >
                          Sign in with Email &amp; Password in Portal
                        </button>
                      </>
                    )}
                  </span>
                </div>
              </form>
            )}
          </div>

          <aside id="contact" className="lg:col-span-5 space-y-6">
            <div className="bg-[#0B192C] text-white rounded-xl border border-[#1D3557] p-7 lg:p-8">
              <p className="text-xs font-semibold tracking-wider text-[#D9B44A] mb-2">
                Physical Chambers &amp; Online Desk
              </p>
              <h3 className="font-display text-2xl font-bold text-white mb-3">
                {FIRM_NAME} — Visit or Connect Online
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed mb-6">
                Meet our Chartered Accountants in person at any of our three offices below, or
                connect online from anywhere in India, UAE, UK, USA, or Singapore.
              </p>

              <div className="space-y-4 text-sm border-t border-[#1D3557] pt-5">
                {OFFICE_LOCATIONS.map((office) => (
                  <div key={office.id} className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                    <div className="space-y-1">
                      <p className="font-semibold text-white">{office.cityTitle}</p>
                      <p className="text-slate-300 text-xs leading-relaxed tabular-nums">
                        {office.address}
                      </p>
                      <div className="flex items-center gap-3 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setCity(office.bookingLabel)}
                          className="text-[#D9B44A] font-semibold hover:underline cursor-pointer"
                        >
                          Select for Office Visit
                        </button>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.mapsQuery)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                        >
                          Directions
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="flex items-start gap-3 pt-3 border-t border-[#1D3557]">
                  <Globe className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-white">
                      Online Desk: India · UAE · UK · USA · Singapore
                    </p>
                    <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      Remote PSU audits, cross-border DTAA tax &amp; stock analysis via portal
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-white tabular-nums">{FIRM_PHONE_DISPLAY}</p>
                    <p className="text-slate-300 text-xs mt-0.5">
                      Direct Phone &amp; WhatsApp · Mon–Sat, 09:30 AM – 07:00 PM IST
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#D9B44A] shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-white break-all">{FIRM_EMAIL}</p>
                    <p className="text-slate-300 text-xs mt-0.5">
                      PSU Tenders, International Tax, Stock Advisory &amp; Audit Inquiries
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
