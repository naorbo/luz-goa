import React, { useMemo, useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  Download,
  ExternalLink,
  MessageSquare,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  AvailabilityConfig,
  BusinessServiceOffer,
  Language,
} from '../types/luz';
import {
  getUpcomingAvailabilityDays,
  minutesToTime,
  timeToMinutes,
} from '../utils/availabilityEngine';
import { buildGoogleCalendarUrl, downloadIcsFile } from '../utils/calendarAndParser';
import { BRAND } from '../config/brand';
import { TermsConsentCheckbox } from './LegalCompliance';

interface CalendlySlotPickerProps {
  lang: Language;
  itemTitleHe: string;
  itemTitleEn: string;
  locationHe: string;
  locationEn: string;
  availableDays?: number[];
  timeSlots?: string[];
  bookedSlots?: Record<string, string[]>;
  availability?: AvailabilityConfig;
  servicesMenu?: BusinessServiceOffer[];
  defaultServiceOfferId?: string;
  fixedDate?: string;
  entityType?: string;
  slotDurationMinutes?: number;
  defaultUserName?: string;
  defaultUserPhone?: string;
  onConfirmSlotBooking: (booking: {
    selectedDate: string;
    selectedSlot: string;
    selectedServiceOffer?: string;
    customerName: string;
    customerPhone: string;
    notes?: string;
    referralCode: string;
  }) => { whatsappUrl: string };
}

export const CalendlySlotPicker: React.FC<CalendlySlotPickerProps> = ({
  lang,
  itemTitleHe,
  itemTitleEn,
  locationHe,
  locationEn,
  availableDays,
  timeSlots,
  bookedSlots,
  availability,
  servicesMenu,
  defaultServiceOfferId,
  fixedDate,
  entityType,
  slotDurationMinutes,
  defaultUserName = '',
  defaultUserPhone = '',
  onConfirmSlotBooking,
}) => {
  const isHe = lang === 'he';

  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    defaultServiceOfferId || servicesMenu?.[0]?.id || ''
  );

  useEffect(() => {
    if (defaultServiceOfferId) {
      setSelectedOfferId(defaultServiceOfferId);
    }
  }, [defaultServiceOfferId]);

  const activeOffer = useMemo(
    () => servicesMenu?.find((s) => s.id === selectedOfferId) || servicesMenu?.[0],
    [servicesMenu, selectedOfferId]
  );

  const effectiveAvailability = activeOffer?.availability || availability;
  const effectiveAvailableDays = activeOffer?.availableDays || availableDays;
  const effectiveTimeSlots = activeOffer?.timeSlots || timeSlots;

  const effectiveDuration =
    activeOffer?.durationMinutes ||
    effectiveAvailability?.slotDurationMinutes ||
    slotDurationMinutes ||
    60;

  const days = useMemo(
    () =>
      getUpcomingAvailabilityDays(
        {
          availableDays: effectiveAvailableDays,
          timeSlots: effectiveTimeSlots,
          bookedSlots,
          availability: effectiveAvailability,
          date: fixedDate,
          type: entityType,
          slotDurationMinutes: effectiveDuration,
        },
        { durationOverrideMinutes: activeOffer?.durationMinutes }
      ),
    [
      effectiveAvailableDays,
      effectiveTimeSlots,
      bookedSlots,
      effectiveAvailability,
      fixedDate,
      entityType,
      effectiveDuration,
      activeOffer?.durationMinutes,
    ]
  );

  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [customerName, setCustomerName] = useState(defaultUserName);
  const [customerPhone, setCustomerPhone] = useState(defaultUserPhone);
  const [notes, setNotes] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [confirmedState, setConfirmedState] = useState<{
    date: string;
    slot: string;
    refCode: string;
    whatsappUrl: string;
    offerLabel?: string;
  } | null>(null);

  // Sync default selected day & first open slot
  useEffect(() => {
    if (days.length === 0) return;
    const validDay = days.find((d) => d.date === selectedDate) || days.find((d) => d.openCount > 0) || days[0];
    if (validDay && validDay.date !== selectedDate) {
      setSelectedDate(validDay.date);
    }
    const activeDayObj = days.find((d) => d.date === (validDay?.date || selectedDate)) || days[0];
    if (activeDayObj) {
      const stillOpen = activeDayObj.slots.some((s) => s.time === selectedSlot && s.available);
      if (!stillOpen) {
        const firstOpen = activeDayObj.slots.find((s) => s.available);
        setSelectedSlot(firstOpen?.time || '');
      }
    }
  }, [days, selectedDate, selectedSlot]);

  const currentDay = days.find((d) => d.date === selectedDate) || days[0];

  const formatPrice = (offer: BusinessServiceOffer) => {
    if (offer.priceCurrency === 'FREE' || offer.priceAmount === 0) return isHe ? 'חינם' : 'Free';
    if (offer.priceCurrency === 'CONTACT') return isHe ? 'בתיאום' : 'Contact';
    if (offer.priceCurrency === 'INR') return `₹${offer.priceAmount.toLocaleString()}`;
    if (offer.priceCurrency === 'ILS') return `₪${offer.priceAmount.toLocaleString()}`;
    return `$${offer.priceAmount.toLocaleString()}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms || !currentDay || !selectedSlot || !customerName.trim() || !customerPhone.trim()) return;
    const slotObj = currentDay.slots.find((s) => s.time === selectedSlot);
    if (!slotObj || !slotObj.available) return;

    const refCode = `${BRAND.refPrefix}-${Math.floor(1000 + Math.random() * 9000)}-CAL`;
    const offerLabel = activeOffer ? (isHe ? activeOffer.nameHe : activeOffer.nameEn) : undefined;
    const { whatsappUrl } = onConfirmSlotBooking({
      selectedDate: currentDay.date,
      selectedSlot,
      selectedServiceOffer: offerLabel,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      notes: notes.trim() || undefined,
      referralCode: refCode,
    });

    setConfirmedState({
      date: currentDay.date,
      slot: selectedSlot,
      refCode,
      whatsappUrl,
      offerLabel,
    });
  };

  if (confirmedState) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center space-y-4 animate-reveal">
        <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h4 className="font-display text-lg font-bold text-canopy-950">
            {isHe ? 'התור שוריין ביומן בהצלחה!' : 'Slot Booked & Confirmed!'}
          </h4>
          <p className="text-xs text-canopy-800">
            {confirmedState.offerLabel ? `${confirmedState.offerLabel} · ` : ''}
            <span className="font-mono font-bold">{confirmedState.date}</span>{' '}
            {isHe ? 'בשעה' : 'at'}{' '}
            <span className="font-mono font-bold">{confirmedState.slot}</span>
          </p>
          <p className="text-[11px] font-mono text-emerald-800">
            {isHe ? 'קוד אישור:' : 'Booking Ref:'} #{confirmedState.refCode}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {confirmedState.whatsappUrl && (
            <a
              href={confirmedState.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="hallmark-btn-primary !py-2 !px-4 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{isHe ? 'שליחת אישור בוואטסאפ' : 'Send Confirmation on WhatsApp'}</span>
            </a>
          )}

          <a
            href={buildGoogleCalendarUrl({
              title: isHe ? itemTitleHe : itemTitleEn,
              description: confirmedState.offerLabel || '',
              location: isHe ? locationHe : locationEn,
              startDate: confirmedState.date,
              startTime: confirmedState.slot,
              endTime: minutesToTime(timeToMinutes(confirmedState.slot) + (effectiveDuration || 60)),
            })}
            target="_blank"
            rel="noreferrer"
            className="hallmark-btn-secondary !py-2 !px-3 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5 text-accent" />
            <span>Google Calendar</span>
          </a>

          <button
            type="button"
            onClick={() =>
              downloadIcsFile({
                title: isHe ? itemTitleHe : itemTitleEn,
                description: confirmedState.offerLabel || '',
                location: isHe ? locationHe : locationEn,
                startDate: confirmedState.date,
                startTime: confirmedState.slot,
                endTime: minutesToTime(timeToMinutes(confirmedState.slot) + (effectiveDuration || 60)),
              })
            }
            className="hallmark-btn-secondary !py-2 !px-3 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-accent" />
            <span>.ics</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setConfirmedState(null)}
          className="text-xs font-semibold text-canopy-700 hover:underline"
        >
          {isHe ? 'קביעת מועד נוסף' : 'Book another slot'}
        </button>
      </div>
    );
  }

  if (days.length === 0) {
    return (
      <div className="rounded-2xl border border-sand-200 bg-sand-50 p-4 text-center text-xs text-muted">
        {isHe
          ? 'אין כרגע חלונות זמן פנויים מוגדרים לימים הקרובים — ניתן לפנות בוואטסאפ ישירות.'
          : 'No open self-booking slots configured for upcoming days — please message on WhatsApp.'}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* 1. Optional Service Selection */}
      {servicesMenu && servicesMenu.length > 0 && (
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-canopy-950">
            {isHe ? '1. בחירת סוג סשן / שירות:' : '1. Choose Session / Service:'}
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {servicesMenu.map((srv) => {
              const selected = (activeOffer?.id || '') === srv.id;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => setSelectedOfferId(srv.id)}
                  className={`text-start p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                    selected
                      ? 'border-accent bg-accent/10 shadow-2xs'
                      : 'border-sand-300 bg-white hover:border-canopy-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-canopy-950 truncate">
                      {isHe ? srv.nameHe : srv.nameEn}
                    </div>
                    <div className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-accent" />
                      <span>
                        {srv.durationMinutes || effectiveDuration} {isHe ? 'דק׳' : 'min'}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-canopy-900 shrink-0 tabular-nums">
                    {formatPrice(srv)}
                  </span>
                </button>
              );
            })}
          </div>
          {activeOffer && (isHe ? activeOffer.descriptionHe : activeOffer.descriptionEn) && (
            <p className="text-[11px] text-canopy-800 bg-sand-100/80 border border-sand-200 rounded-lg px-3 py-2 leading-relaxed">
              {isHe ? activeOffer.descriptionHe : activeOffer.descriptionEn}
            </p>
          )}
        </div>
      )}

      {/* 2. Interactive Date Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-canopy-950 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-accent" />
            <span>
              {servicesMenu && servicesMenu.length > 0
                ? isHe
                  ? '2. בחירת תאריך פנוי:'
                  : '2. Pick an Available Date:'
                : isHe
                ? '1. בחירת תאריך פנוי:'
                : '1. Pick an Available Date:'}
            </span>
          </label>
          <span className="text-[11px] text-muted">
            {effectiveDuration} {isHe ? 'דקות לסשן' : 'min session'}
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1.5 no-scrollbar">
          {days.map((d) => {
            const isSelected = currentDay?.date === d.date;
            const disabled = d.openCount === 0;
            return (
              <button
                key={d.date}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setSelectedDate(d.date);
                  const first = d.slots.find((s) => s.available);
                  setSelectedSlot(first?.time || '');
                }}
                className={`shrink-0 min-w-[84px] px-3 py-2 rounded-xl border text-center transition-all ${
                  disabled
                    ? 'bg-sand-100 border-sand-200 text-muted/60 cursor-not-allowed'
                    : isSelected
                    ? 'bg-canopy-900 text-sand-50 border-canopy-900 shadow-sm'
                    : 'bg-white border-sand-300 text-canopy-900 hover:border-accent'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap">
                  {isHe ? d.labelHe : d.labelEn}
                </div>
                <div
                  className={`text-[10px] mt-0.5 font-semibold ${
                    disabled
                      ? 'text-muted/60'
                      : isSelected
                      ? 'text-ochre-300'
                      : 'text-emerald-700'
                  }`}
                >
                  {disabled
                    ? isHe
                      ? 'מלא'
                      : 'Full'
                    : isHe
                    ? `${d.openCount} פנויות`
                    : `${d.openCount} open`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Interactive Time Slots */}
      {currentDay && (
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-canopy-950 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-accent" />
            <span>
              {isHe ? 'בחירת שעה פנויה:' : 'Select an Open Time:'}
            </span>
          </label>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {currentDay.slots.map((slot) => {
              const isSelected = selectedSlot === slot.time && slot.available;
              return (
                <button
                  key={slot.time}
                  type="button"
                  disabled={!slot.available}
                  onClick={() => setSelectedSlot(slot.time)}
                  className={`py-2 px-2 rounded-xl border text-xs font-mono font-bold transition-all tabular-nums ${
                    !slot.available
                      ? 'bg-sand-100 border-sand-200 text-muted/45 line-through cursor-not-allowed'
                      : isSelected
                      ? 'bg-terracotta-500 border-terracotta-500 text-white shadow-sm'
                      : 'bg-white border-sand-300 text-canopy-950 hover:border-accent hover:bg-accent/5'
                  }`}
                >
                  {slot.time}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Instant Self-Booking Details */}
      {selectedSlot && (
        <div className="rounded-xl bg-sand-100/80 border border-sand-200 p-3.5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-canopy-900">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>
              {isHe
                ? `שיבוץ מיידי ליום ${currentDay?.labelHe} בשעה ${selectedSlot}`
                : `Instant booking for ${currentDay?.labelEn} at ${selectedSlot}`}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={isHe ? 'השם המלא שלך *' : 'Your full name *'}
              className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs font-medium text-canopy-950"
            />
            <input
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder={isHe ? 'טלפון וואטסאפ (למשל +972...) *' : 'WhatsApp phone *'}
              className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs font-mono text-canopy-950"
            />
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isHe ? 'הערה קצרה לספק (אופציונלי)' : 'Short note for provider (optional)'}
            className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs text-canopy-950"
          />

          <TermsConsentCheckbox
            checked={acceptedTerms}
            onChange={setAcceptedTerms}
            lang={lang}
          />

          <button
            type="submit"
            disabled={!acceptedTerms}
            className="w-full hallmark-btn-primary !py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-40"
          >
            <UserCheck className="w-4 h-4" />
            <span>
              {isHe
                ? `שריין לי את ${selectedSlot} אוטומטית`
                : `Confirm & Book ${selectedSlot}`}
            </span>
          </button>
        </div>
      )}
    </form>
  );
};
