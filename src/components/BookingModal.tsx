import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Phone,
  CheckCircle2,
  Download,
  ExternalLink,
  MessageSquare,
  Wifi,
  Zap,
  Home,
  AlertCircle,
  Users,
  Globe,
  Hash,
  Share2,
} from 'lucide-react';
import { shareLuzEvent } from '../utils/shareUtils';
import { TermsConsentCheckbox } from './LegalCompliance';
import {
  LuzEntity,
  BookingRecord,
  Language,
  LeadReferralEvent,
  ReferralActionType,
  ClickAnalyticsEvent,
} from '../types/luz';
import { downloadIcsFile, buildGoogleCalendarUrl } from '../utils/calendarAndParser';
import {
  appendLuzAttributionParams,
  buildEntityWhatsAppReferralUrl,
  createBookingReferralCode,
  generateLuzReferralCode,
  hasValidPublisherPhone,
  resolveProviderContactLang,
} from '../utils/referralAndAlerts';
import {
  getNextAvailableSlotLabel,
  getTodayIstDateStr,
  getUpcomingAvailabilityDays,
  hasSelfBookingAvailability,
} from '../utils/availabilityEngine';

interface BookingModalProps {
  entity: LuzEntity | null;
  lang: Language;
  defaultUserName: string;
  defaultUserPhone: string;
  onClose: () => void;
  onConfirmBooking: (booking: Omit<BookingRecord, 'id' | 'createdAt' | 'status'>) => void;
  onTrackReferral: (
    event: Omit<LeadReferralEvent, 'id' | 'createdAt' | 'channelsDispatched' | 'environment'>
  ) => void;
  onTrackClick?: (
    event: Omit<ClickAnalyticsEvent, 'id' | 'sessionId' | 'timestamp' | 'environment'>
  ) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  entity,
  lang,
  defaultUserName,
  defaultUserPhone,
  onClose,
  onConfirmBooking,
  onTrackReferral,
  onTrackClick,
}) => {
  if (!entity) return null;

  const isHe = lang === 'he';
  const title = isHe ? entity.titleHe : entity.titleEn;
  const description = isHe ? entity.descriptionHe : entity.descriptionEn;
  const location = isHe ? entity.locationDetailsHe : entity.locationDetailsEn;
  const hostDisplay = isHe ? entity.hostName : entity.hostNameEn || entity.hostName;
  const hasValidHostPhone = hasValidPublisherPhone(entity);
  const supportsSlotBooking = hasSelfBookingAvailability(entity);

  const availabilityDays = useMemo(() => {
    if (!supportsSlotBooking) return [];
    return getUpcomingAvailabilityDays(entity, {
      fixedDate: entity.type === 'event' ? entity.date : undefined,
    });
  }, [entity, supportsSlotBooking]);

  const nextAvailable = useMemo(
    () => (supportsSlotBooking ? getNextAvailableSlotLabel(entity, isHe) : null),
    [entity, supportsSlotBooking, isHe]
  );

  const firstOpenDay = useMemo(
    () => availabilityDays.find((d) => d.openCount > 0) || availabilityDays[0],
    [availabilityDays]
  );

  const [customerName, setCustomerName] = useState(defaultUserName);
  const [customerPhone, setCustomerPhone] = useState(defaultUserPhone);
  const [participantsCount, setParticipantsCount] = useState(1);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
    () => firstOpenDay?.date || entity.date || getTodayIstDateStr()
  );
  const [selectedSlot, setSelectedSlot] = useState(
    () =>
      firstOpenDay?.slots.find((s) => s.available)?.time ||
      (entity.timeSlots && entity.timeSlots.length > 0
        ? entity.timeSlots[0]
        : entity.startTime || '17:00')
  );
  const [rentalFrom, setRentalFrom] = useState(() => getTodayIstDateStr());
  const [rentalTo, setRentalTo] = useState(() => getTodayIstDateStr());
  const [reminderChannel, setReminderChannel] = useState<'whatsapp' | 'calendar_ics' | 'both'>('both');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [referralNonce, setReferralNonce] = useState(1);
  const [confirmedRefCode, setConfirmedRefCode] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (supportsSlotBooking && firstOpenDay) {
      setSelectedDate(firstOpenDay.date);
      const firstOpenSlot = firstOpenDay.slots.find((s) => s.available)?.time;
      if (firstOpenSlot) setSelectedSlot(firstOpenSlot);
    } else if (entity?.date) {
      setSelectedDate(entity.date);
    }
  }, [entity?.id]);

  const handleShare = async (wasRegistered = false) => {
    const scheduleSummary =
      entity.type === 'rental'
        ? `${rentalFrom} → ${rentalTo}`
        : `${selectedDate} ${isHe ? 'בשעה' : 'at'} ${selectedSlot}`;
    const res = await shareLuzEvent(entity, {
      isHe,
      wasRegistered,
      customSchedule: scheduleSummary,
      customerName,
    });
    if (res.method === 'clipboard') {
      setShareFeedback(isHe ? 'הקישור הועתק!' : 'Link copied!');
      setTimeout(() => setShareFeedback(null), 3000);
    } else if (res.method === 'native') {
      setShareFeedback(isHe ? 'שותף!' : 'Shared!');
      setTimeout(() => setShareFeedback(null), 2500);
    }
  };

  const entityTypeLabelHe =
    entity.type === 'rental'
      ? 'השכרת נכס / סאבלט'
      : entity.type === 'service'
      ? 'משאב / שירות שעתי'
      : entity.type === 'workshop'
      ? 'חוג / סדנה קבועה'
      : 'אירוע חד-פעמי';

  const trackEntityLead = (
    actionType: ReferralActionType,
    refCode: string,
    extra?: {
      customerName?: string;
      customerPhone?: string;
      serviceOrDateSummary?: string;
    }
  ) => {
    const providerContactLang = resolveProviderContactLang(
      entity.preferredContactLang,
      entity.hostPhone,
      entity.hostName
    );
    onTrackReferral({
      referralCode: refCode,
      actionType,
      providerId: entity.id,
      providerNameHe: entity.titleHe,
      providerNameEn: entity.titleEn,
      ownerOrHostName: hostDisplay,
      providerPhone: entity.hostPhone,
      providerCategoryOrType: entityTypeLabelHe,
      area: entity.area,
      providerContactLang,
      customerName: extra?.customerName || customerName.trim() || undefined,
      customerPhone: extra?.customerPhone || customerPhone.trim() || undefined,
      serviceOrDateSummary: extra?.serviceOrDateSummary,
    });

    const mappedAnalyticsType =
      actionType === 'whatsapp_click'
        ? 'whatsapp_direct_click'
        : actionType === 'whatsapp_group_click'
        ? 'whatsapp_group_click'
        : actionType === 'website_click'
        ? 'website_click'
        : actionType === 'rental_booking'
        ? 'rental_booking'
        : actionType === 'slot_booking'
        ? 'business_slot_click'
        : 'event_rsvp';

    onTrackClick?.({
      eventType: mappedAnalyticsType,
      targetId: entity.id,
      targetTitleHe: entity.titleHe,
      targetTitleEn: entity.titleEn,
      targetType: entity.type === 'service' ? 'business' : 'event',
      categoryOrType: entity.type,
      area: entity.area,
      providerOrHostName: hostDisplay,
      providerPhone: entity.hostPhone,
      metadata: {
        referralCode: refCode,
        ...extra,
      },
    });

    setReferralNonce((n) => n + 1);
  };

  useEffect(() => {
    if (entity) {
      onTrackClick?.({
        eventType: 'modal_open',
        targetId: entity.id,
        targetTitleHe: entity.titleHe,
        targetTitleEn: entity.titleEn,
        targetType: entity.type === 'service' ? 'business' : 'event',
        categoryOrType: entity.type,
        area: entity.area,
        providerOrHostName: hostDisplay,
        providerPhone: entity.hostPhone,
      });
    }
  }, [entity?.id]);

  const modalRefCode = generateLuzReferralCode(entity.id, referralNonce);

  // Check if selected slot is already booked for self-booking slots (services & events with availability)
  const bookedForDate = useMemo(() => {
    if (!supportsSlotBooking || !entity.bookedSlots) return [];
    return entity.bookedSlots[selectedDate] || [];
  }, [entity, selectedDate, supportsSlotBooking]);

  // Calculate rental nights, price, and date conflict
  const rentalCalculation = useMemo(() => {
    if (entity.type !== 'rental') return { nights: 0, total: 0, conflict: null as string | null };
    const start = new Date(rentalFrom);
    const end = new Date(rentalTo);
    const diffMs = end.getTime() - start.getTime();
    const nights = Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
    const pricePerNight = entity.pricePerNight || entity.priceAmount || 3500;
    const total = nights * pricePerNight;

    let conflict: string | null = null;
    if (nights <= 0) {
      conflict = isHe ? 'תאריך יציאה חייב להיות אחרי תאריך כניסה' : 'Check-out must be after check-in date';
    } else if (entity.bookedRanges) {
      for (const r of entity.bookedRanges) {
        if (rentalFrom < r.to && rentalTo > r.from) {
          conflict = isHe
            ? `התאריכים מתנגשים עם הזמנה קיימת (${r.from} עד ${r.to})`
            : `Dates overlap with an existing booking (${r.from} to ${r.to})`;
          break;
        }
      }
    }
    return { nights, total, conflict };
  }, [entity, rentalFrom, rentalTo, isHe]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) return;
    if (entity.type === 'rental' && rentalCalculation.conflict) return;
    if (supportsSlotBooking && bookedForDate.includes(selectedSlot)) return;

    const bookingRef = createBookingReferralCode();
    setConfirmedRefCode(bookingRef);

    onConfirmBooking({
      referralCode: bookingRef,
      entityId: entity.id,
      entityTitleHe: entity.titleHe,
      entityTitleEn: entity.titleEn,
      entityType: entity.type,
      customerName,
      customerPhone,
      participantsCount,
      selectedDate: entity.type === 'rental' ? rentalFrom : selectedDate,
      selectedSlot: entity.type === 'rental' ? 'Check-in 14:00' : selectedSlot,
      rentalFrom: entity.type === 'rental' ? rentalFrom : undefined,
      rentalTo: entity.type === 'rental' ? rentalTo : undefined,
      totalPrice:
        entity.type === 'rental'
          ? rentalCalculation.total
          : entity.priceAmount * participantsCount,
      currency: entity.priceCurrency,
      reminderChannel,
      notes,
    });

    const scheduleSummary =
      entity.type === 'rental'
        ? `${rentalFrom} → ${rentalTo} (${rentalCalculation.nights} ${isHe ? 'לילות' : 'nights'})`
        : `${selectedDate} ${isHe ? 'בשעה' : 'at'} ${selectedSlot}`;

    const actionType: ReferralActionType =
      entity.type === 'rental'
        ? 'rental_booking'
        : supportsSlotBooking
        ? 'slot_booking'
        : 'event_rsvp';

    trackEntityLead(actionType, bookingRef, {
      customerName,
      customerPhone,
      serviceOrDateSummary: `${scheduleSummary} | ${isHe ? 'משתתפים' : 'Participants'}: ${participantsCount}`,
    });

    if (reminderChannel === 'calendar_ics' || reminderChannel === 'both') {
      downloadIcsFile({
        title: `${title} (WADO)`,
        description: `${description}\nHost: ${hostDisplay} (${entity.hostPhone})\nWADO Ref: #${bookingRef}`,
        location,
        startDate: entity.type === 'rental' ? rentalFrom : selectedDate,
        startTime: entity.type === 'rental' ? '14:00' : selectedSlot,
        endDate: entity.type === 'rental' ? rentalTo : undefined,
        endTime: entity.endTime || '19:30',
      });
    }

    setSubmitted(true);
  };

  const gcalUrl = buildGoogleCalendarUrl({
    title: `${title} (WADO)`,
    description,
    location,
    startDate: entity.type === 'rental' ? rentalFrom : selectedDate,
    startTime: entity.type === 'rental' ? '14:00' : selectedSlot,
    endDate: entity.type === 'rental' ? rentalTo : undefined,
    endTime: entity.endTime || '19:30',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canopy-950/70 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-sand-50 rounded-2xl shadow-elevated overflow-hidden my-8 animate-reveal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div className="relative h-44 bg-canopy-900 overflow-hidden">
          <img
            src={entity.imageUrl}
            alt={title}
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-canopy-950 via-canopy-950/50 to-transparent" />
          <div className="absolute top-4 end-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleShare(submitted)}
              className="h-9 px-3.5 rounded-full bg-canopy-950/70 text-sand-50 flex items-center gap-1.5 hover:bg-canopy-900 transition-colors text-xs font-semibold backdrop-blur-xs border border-white/10"
              title={isHe ? 'שיתוף אירוע' : 'Share event'}
            >
              <Share2 className="w-4 h-4 text-ochre-400" />
              <span>{shareFeedback || (isHe ? 'שיתוף' : 'Share')}</span>
            </button>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-canopy-950/70 text-sand-50 flex items-center justify-center hover:bg-canopy-900 transition-colors border border-white/10"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="absolute bottom-4 inset-x-6 text-sand-50">
            <h2 className="font-display text-2xl md:text-3xl font-bold leading-snug">
              {title}
            </h2>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-sand-200">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-ochre-400" />
                {location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-terracotta-400" />
                {hostDisplay}
                {hasValidHostPhone ? ` (${entity.hostPhone})` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 md:p-8">
          {submitted ? (
            <div className="py-6 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-canopy-100 text-canopy-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-2xl font-bold text-canopy-900">
                  {isHe ? 'ההרשמה והשריון נקלטו בהצלחה!' : 'Booking & RSVP Confirmed!'}
                </h3>
                {confirmedRefCode && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sand-200/80 border border-sand-300 text-xs font-mono font-bold text-canopy-900 tabular-nums">
                    <Hash className="w-3.5 h-3.5 text-terracotta-500" />
                    <span>{isHe ? 'מזהה הפניה מ-WADO:' : 'WADO Referral:'} #{confirmedRefCode}</span>
                  </div>
                )}
                <p className="text-sm text-canopy-600 max-w-md mx-auto">
                  {hasValidHostPhone
                    ? isHe
                      ? `שריינו עבור ${customerName}. נשלחה התראה למערכת WADO, בלחיצה על כפתור הוואטסאפ המארח יראה שהגעתם דרך פלטפורמת WADO.`
                      : `Reserved for ${customerName}. Click the WhatsApp button below so the host immediately sees your WADO booking reference.`
                    : isHe
                    ? `שריינו עבור ${customerName}. פרטי השריון נקלטו בלוח של WADO.`
                    : `Reserved for ${customerName}. Your RSVP has been recorded on the WADO board.`}
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {hasValidHostPhone ? (
                  <a
                    href={buildEntityWhatsAppReferralUrl(
                      entity,
                      confirmedRefCode || 'WADO-RSVP',
                      'booked',
                      {
                        customerName,
                        customerPhone,
                        participantsCount,
                        scheduleSummary:
                          entity.type === 'rental'
                            ? `${rentalFrom} → ${rentalTo}`
                            : `${selectedDate} ${selectedSlot}`,
                      }
                    )}
                    onClick={() =>
                      onTrackClick?.({
                        eventType: 'whatsapp_direct_click',
                        targetId: entity.id,
                        targetTitleHe: entity.titleHe,
                        targetTitleEn: entity.titleEn,
                        targetType: entity.type === 'service' ? 'business' : 'event',
                        categoryOrType: entity.type,
                        area: entity.area,
                        providerOrHostName: hostDisplay,
                        providerPhone: entity.hostPhone,
                        metadata: {
                          referralCode: confirmedRefCode,
                          postBooking: true,
                        },
                      })
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta-500 text-white text-sm font-semibold hover:bg-terracotta-600 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {isHe
                      ? 'שליחת אישור בוואטסאפ למארח (עם שיוך WADO)'
                      : 'Send WADO Booking to Host on WhatsApp'}
                  </a>
                ) : entity.whatsappGroupUrl ? (
                  <a
                    href={entity.whatsappGroupUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta-500 text-white text-sm font-semibold hover:bg-terracotta-600 transition-colors"
                  >
                    <Users className="w-4 h-4" />
                    {isHe ? 'הצטרפות לקבוצת הוואטסאפ של הפעילות' : 'Join Activity WhatsApp Group'}
                  </a>
                ) : null}

                <a
                  href={gcalUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    onTrackClick?.({
                      eventType: 'calendar_add',
                      targetId: entity.id,
                      targetTitleHe: entity.titleHe,
                      targetTitleEn: entity.titleEn,
                      targetType: 'event',
                      categoryOrType: entity.type,
                      area: entity.area,
                      providerOrHostName: hostDisplay,
                      providerPhone: entity.hostPhone,
                      metadata: { method: 'google_calendar' },
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-canopy-800 text-sand-50 text-sm font-medium hover:bg-canopy-700 transition-colors"
                >
                  <Calendar className="w-4 h-4 text-ochre-400" />
                  {isHe ? 'הוספה ל-Google Calendar' : 'Add to Google Calendar'}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onTrackClick?.({
                      eventType: 'calendar_add',
                      targetId: entity.id,
                      targetTitleHe: entity.titleHe,
                      targetTitleEn: entity.titleEn,
                      targetType: 'event',
                      categoryOrType: entity.type,
                      area: entity.area,
                      providerOrHostName: hostDisplay,
                      providerPhone: entity.hostPhone,
                      metadata: { method: 'ics_download' },
                    });
                    downloadIcsFile({
                      title: `${title} (WADO)`,
                      description: `${description}\nWADO Ref: #${confirmedRefCode}`,
                      location,
                      startDate: entity.type === 'rental' ? rentalFrom : selectedDate,
                      startTime: entity.type === 'rental' ? '14:00' : selectedSlot,
                      endDate: entity.type === 'rental' ? rentalTo : undefined,
                      endTime: entity.endTime || '19:30',
                    });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-canopy-200 bg-white text-canopy-800 text-sm font-medium hover:bg-sand-100 transition-colors"
                >
                  <Download className="w-4 h-4 text-terracotta-500" />
                  {isHe ? 'הורדת קובץ יומן (.ics)' : 'Download .ics File'}
                </button>

                <button
                  type="button"
                  onClick={() => handleShare(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent/90 transition-all shadow-sm active:scale-[0.98]"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{shareFeedback || (isHe ? 'שיתוף האירוע עם חברים' : 'Share Event with Friends')}</span>
                </button>
              </div>

              <div className="pt-4">
                <button
                  onClick={onClose}
                  className="text-sm font-medium text-canopy-600 underline underline-offset-4 hover:text-canopy-900"
                >
                  {isHe ? 'חזרה ללוח WADO' : 'Back to WADO Schedule'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-3">
                <p className="text-sm text-canopy-700 leading-relaxed">{description}</p>

                <div className="flex flex-wrap items-center gap-2">
                  {entity.websiteUrl && (
                    <a
                      href={appendLuzAttributionParams(entity.websiteUrl, modalRefCode)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() =>
                        trackEntityLead('website_click', modalRefCode, {
                          serviceOrDateSummary: entity.websiteUrl,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sand-300 text-xs font-semibold text-canopy-800 hover:border-canopy-700 transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 text-terracotta-500" />
                      <span>{isHe ? 'אתר רשמי / הרשמה' : 'Official Website'}</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>
                  )}
                  {entity.whatsappGroupUrl && (
                    <a
                      href={entity.whatsappGroupUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() =>
                        trackEntityLead('whatsapp_group_click', modalRefCode, {
                          serviceOrDateSummary: 'מעבר לקבוצת הוואטסאפ של הפעילות',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sand-300 text-xs font-semibold text-canopy-800 hover:border-canopy-700 transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 text-canopy-600" />
                      <span>{isHe ? 'הצטרפות לקבוצת הוואטסאפ' : 'Join WhatsApp Group'}</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>
                  )}
                  {entity.mapUrl && (
                    <a
                      href={entity.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() =>
                        onTrackClick?.({
                          eventType: 'map_click',
                          targetId: entity.id,
                          targetTitleHe: entity.titleHe,
                          targetTitleEn: entity.titleEn,
                          targetType: entity.type === 'service' ? 'business' : 'event',
                          categoryOrType: entity.type,
                          area: entity.area,
                          providerOrHostName: hostDisplay,
                          providerPhone: entity.hostPhone,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sand-300 text-xs font-semibold text-canopy-800 hover:border-canopy-700 transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5 text-ochre-600" />
                      <span>{isHe ? 'מיקום ב-Google Maps' : 'Google Maps Pin'}</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>
                  )}
                  {hasValidHostPhone && (
                    <a
                      href={buildEntityWhatsAppReferralUrl(entity, modalRefCode, 'direct', {
                        customerName,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() =>
                        trackEntityLead('whatsapp_click', modalRefCode, {
                          serviceOrDateSummary: 'פנייה ישירה למארגן מתוך כרטיס הפעילות',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sand-100 border border-sand-300 text-xs font-semibold text-canopy-900 hover:border-terracotta-500 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-terracotta-500" />
                      <span>{isHe ? 'פנייה ישירה למארגן בוואטסאפ' : 'Direct WhatsApp'}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* ENTITY-SPECIFIC SCHEDULING CONTROLS */}
              {supportsSlotBooking && (
                <div className="p-4 rounded-xl bg-sand-100 border border-sand-300 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm text-canopy-900 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-terracotta-500" />
                      {isHe
                        ? 'בחירת תאריך ומשבצת שעה פנויה (יומן זמינות חי)'
                        : 'Select Date & Available Time Slot (Live Calendar)'}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {nextAvailable && (
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-semibold">
                          {nextAvailable.label}
                        </span>
                      )}
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-canopy-800 text-ochre-400 font-medium tabular-nums">
                        {entity.availability?.slotDurationMinutes || entity.slotDurationMinutes || 60}{' '}
                        {isHe ? 'דק׳' : 'min'}
                      </span>
                    </div>
                  </div>

                  {/* Dynamic IST Date Strip */}
                  {availabilityDays.length === 0 ? (
                    <div className="p-3 rounded-lg bg-white border border-sand-200 text-xs text-muted text-center">
                      {isHe
                        ? 'אין כרגע משבצות פנויות בטווח הקרוב. נסו לפנות ישירות למארח בוואטסאפ.'
                        : 'No open slots found in the upcoming window. Try contacting the host via WhatsApp.'}
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {availabilityDays.map((day) => {
                          const active = selectedDate === day.date;
                          const hasOpen = day.openCount > 0;
                          return (
                            <button
                              key={day.date}
                              type="button"
                              onClick={() => {
                                setSelectedDate(day.date);
                                const firstOpen = day.slots.find((s) => s.available)?.time;
                                if (firstOpen) setSelectedSlot(firstOpen);
                              }}
                              className={`shrink-0 min-w-[82px] py-2 px-2.5 rounded-xl text-xs font-medium transition-colors tabular-nums flex flex-col items-center gap-0.5 ${
                                active
                                  ? 'bg-canopy-800 text-sand-50 shadow-sm'
                                  : hasOpen
                                  ? 'bg-white text-canopy-700 border border-sand-300 hover:border-canopy-600'
                                  : 'bg-sand-200/70 text-canopy-500/60 border border-sand-200'
                              }`}
                            >
                              <span className="font-bold">
                                {isHe ? day.labelHe : day.labelEn}
                              </span>
                              <span
                                className={`text-[10px] ${
                                  active
                                    ? 'text-ochre-300'
                                    : hasOpen
                                    ? 'text-emerald-700'
                                    : 'text-canopy-500/70'
                                }`}
                              >
                                {hasOpen
                                  ? `${day.openCount} ${isHe ? 'פנויים' : 'open'}`
                                  : isHe
                                  ? 'מלא'
                                  : 'Full'}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Time Slots for Selected Day */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-canopy-600">
                          {isHe
                            ? `משבצות זמן לתאריך ${selectedDate}:`
                            : `Time Slots for ${selectedDate}:`}
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {(
                            availabilityDays.find((d) => d.date === selectedDate)?.slots || []
                          ).map((slot) => {
                            const disabled = !slot.available;
                            const isSelected = selectedSlot === slot.time && slot.available;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={disabled}
                                onClick={() => setSelectedSlot(slot.time)}
                                className={`px-3 py-2 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                                  disabled
                                    ? 'bg-sand-200 text-canopy-500/50 line-through cursor-not-allowed'
                                    : isSelected
                                    ? 'bg-terracotta-500 text-white shadow-sm'
                                    : 'bg-white text-canopy-800 border border-sand-300 hover:border-terracotta-500'
                                }`}
                              >
                                {slot.time}
                                {slot.endTime ? `–${slot.endTime}` : ''}{' '}
                                {slot.isBooked
                                  ? isHe
                                    ? '(תפוס)'
                                    : '(Booked)'
                                  : slot.isPast
                                  ? isHe
                                    ? '(עבר)'
                                    : '(Past)'
                                  : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {entity.type === 'rental' && (
                <div className="p-4 rounded-xl bg-lagoon-50 border border-lagoon-100 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm text-lagoon-700 flex items-center gap-2">
                      <Home className="w-4 h-4" />
                      {isHe
                        ? 'שריון טווח תאריכים להשכרת נכס (Date Range)'
                        : 'Select Check-in & Check-out Dates'}
                    </h3>
                    <div className="flex items-center gap-3 text-xs text-lagoon-700">
                      {entity.hasFiberWifi && (
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Wifi className="w-3.5 h-3.5" /> Fiber {entity.wifiSpeedMbps || 100}Mbps
                        </span>
                      )}
                      {entity.hasPowerBackup && (
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Zap className="w-3.5 h-3.5 text-ochre-600" />{' '}
                          {isHe ? 'גיבוי חשמל' : 'Power Backup'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-canopy-700 mb-1">
                        {isHe ? 'מתאריך (Check-in):' : 'Check-in Date:'}
                      </label>
                      <input
                        type="date"
                        value={rentalFrom}
                        min={entity.availableFrom || '2026-10-18'}
                        max={entity.availableTo || '2026-12-31'}
                        onChange={(e) => setRentalFrom(e.target.value)}
                        className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm tabular-nums"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-canopy-700 mb-1">
                        {isHe ? 'עד תאריך (Check-out):' : 'Check-out Date:'}
                      </label>
                      <input
                        type="date"
                        value={rentalTo}
                        min={rentalFrom}
                        max={entity.availableTo || '2026-12-31'}
                        onChange={(e) => setRentalTo(e.target.value)}
                        className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm tabular-nums"
                        required
                      />
                    </div>
                  </div>

                  {entity.bookedRanges && entity.bookedRanges.length > 0 && (
                    <div className="text-xs text-canopy-600">
                      <span className="font-medium">
                        {isHe ? 'תאריכים תפוסים בנכס:' : 'Already reserved dates:'}
                      </span>{' '}
                      {entity.bookedRanges.map((r, i) => (
                        <span
                          key={i}
                          className="inline-block bg-white border border-sand-300 rounded px-2 py-0.5 mx-1 tabular-nums"
                        >
                          {r.from} → {r.to}
                        </span>
                      ))}
                    </div>
                  )}

                  {rentalCalculation.conflict ? (
                    <div className="flex items-center gap-2 text-xs font-medium text-terracotta-600 bg-terracotta-50 px-3 py-2 rounded-lg">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {rentalCalculation.conflict}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-sm font-medium text-canopy-900 bg-white px-3.5 py-2.5 rounded-lg border border-sand-200 tabular-nums">
                      <span>
                        {rentalCalculation.nights} {isHe ? 'לילות' : 'nights'} × ₹
                        {(entity.pricePerNight || entity.priceAmount).toLocaleString()}
                      </span>
                      <span className="text-base font-bold text-lagoon-700">
                        {isHe ? 'סה"כ:' : 'Total:'} ₹{rentalCalculation.total.toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* USER DETAILS */}
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-canopy-700 mb-1">
                    {isHe ? 'שם מלא (הורה / מזמין)' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-canopy-700 mb-1">
                    {isHe ? 'טלפון וואטסאפ לתזכורות ואישור' : 'WhatsApp Phone'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-xl border border-sand-300 bg-white px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-canopy-700 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {isHe ? 'מספר משתתפים / נפשות' : 'Participants'}
                    </span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={participantsCount}
                    onChange={(e) => setParticipantsCount(parseInt(e.target.value, 10) || 1)}
                    className="w-full rounded-xl border border-sand-300 bg-white px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* SMART REMINDER CHANNEL */}
              <div className="p-4 rounded-2xl bg-sand-100 border border-sand-300 space-y-2.5">
                <label className="block text-xs font-semibold text-canopy-800">
                  {isHe
                    ? 'אופן קבלת אישור ותזכורת לפעילות:'
                    : 'Confirmation & Reminder Preference:'}
                </label>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'both',
                      labelHe: 'קובץ יומן ותזכורת הודעה',
                      labelEn: 'Calendar (.ics) + Reminder Alert',
                    },
                    {
                      id: 'whatsapp',
                      labelHe: 'הודעת תזכורת בלבד',
                      labelEn: 'Notification Message Only',
                    },
                    {
                      id: 'calendar_ics',
                      labelHe: 'זימון ליומן אישי (.ics)',
                      labelEn: 'Calendar Invite (.ics) Only',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setReminderChannel(opt.id as any)}
                      className={`py-3 px-3.5 rounded-xl text-xs font-semibold text-start border active:scale-[0.98] transition-all ${
                        reminderChannel === opt.id
                          ? 'bg-canopy-900 text-white border-canopy-900 shadow-xs'
                          : 'bg-white text-canopy-800 border-sand-300 hover:border-canopy-600'
                      }`}
                    >
                      {isHe ? opt.labelHe : opt.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <TermsConsentCheckbox
                checked={acceptedTerms}
                onChange={setAcceptedTerms}
                lang={lang}
              />

              {/* SUBMIT FOOTER */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl text-sm font-semibold text-canopy-700 bg-sand-100 hover:bg-sand-200 active:scale-[0.97] transition-all min-h-[44px] text-center"
                >
                  {isHe ? 'ביטול' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={
                    !acceptedTerms ||
                    (entity.type === 'rental' && !!rentalCalculation.conflict) ||
                    (entity.type === 'service' && bookedForDate.includes(selectedSlot))
                  }
                  className="px-6 py-3 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white text-sm font-semibold shadow-sm hover:shadow-md disabled:opacity-40 active:scale-[0.97] transition-all min-h-[44px] text-center"
                >
                  {entity.type === 'rental'
                    ? isHe
                      ? 'שריון תאריכים וקבלת תזכורת'
                      : 'Reserve Dates & Remind Me'
                    : entity.type === 'service'
                    ? isHe
                      ? `קביעת תור ל-${selectedSlot}`
                      : `Book Slot at ${selectedSlot}`
                    : isHe
                    ? 'אישור הגעה וקבלת תזכורת'
                    : 'Confirm RSVP & Reminder'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
