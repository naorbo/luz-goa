import React, { useEffect, useState } from 'react';
import {
  X,
  MessageSquare,
  Phone,
  MapPin,
  Instagram,
  Globe,
  Calendar,
  Clock,
  CheckCircle2,
  Share2,
  Sparkles,
  TreePine,
  Wifi,
  Car,
  UtensilsCrossed,
  ShieldCheck,
  ExternalLink,
  SlidersHorizontal,
  Edit3,
  Plus,
} from 'lucide-react';
import {
  AvailabilityConfig,
  BookingRecord,
  CommunityBusiness,
  Language,
  LuzEntity,
  BusinessServiceOffer,
  LeadReferralEvent,
  ClickAnalyticsEvent,
  ReferralActionType,
} from '../types/luz';
import {
  appendLuzAttributionParams,
  buildBusinessBookingConfirmationWaUrl,
  buildBusinessWhatsAppReferralUrl,
  createBookingReferralCode,
  generateLuzReferralCode,
  resolveProviderContactLang,
} from '../utils/referralAndAlerts';
import {
  getNextAvailableSlotLabel,
  hasSelfBookingAvailability,
  resolveAvailabilityConfig,
} from '../utils/availabilityEngine';
import { CalendlySlotPicker } from './CalendlySlotPicker';
import { AvailabilityConfigurator } from './AvailabilityConfigurator';

interface BusinessProfileModalProps {
  business: CommunityBusiness;
  lang: Language;
  categoryLabel?: string;
  onClose: () => void;
  onBookSlot: (business: CommunityBusiness, offerId?: string) => void;
  onBookBusinessSlot?: (
    businessId: string,
    booking: Omit<BookingRecord, 'id' | 'createdAt' | 'status'>
  ) => void;
  onUpdateBusiness?: (updatedBusiness: CommunityBusiness) => void;
  isAdmin?: boolean;
  defaultUserName?: string;
  defaultUserPhone?: string;
  relatedEvents?: LuzEntity[];
  onSelectEvent?: (entity: LuzEntity) => void;
  onEditEvent?: (event: LuzEntity) => void;
  onAddEventForBusiness?: (business: CommunityBusiness) => void;
  onTrackReferral?: (
    partial: Omit<LeadReferralEvent, 'id' | 'createdAt' | 'channelsDispatched' | 'environment'>
  ) => void;
  onTrackClick?: (
    event: Omit<ClickAnalyticsEvent, 'id' | 'sessionId' | 'timestamp' | 'environment'>
  ) => void;
}

export const BusinessProfileModal: React.FC<BusinessProfileModalProps> = ({
  business,
  lang,
  categoryLabel,
  onClose,
  onBookSlot,
  onBookBusinessSlot,
  onUpdateBusiness,
  isAdmin = false,
  defaultUserName = '',
  defaultUserPhone = '',
  relatedEvents = [],
  onSelectEvent,
  onEditEvent,
  onAddEventForBusiness,
  onTrackReferral,
  onTrackClick,
}) => {
  const isHe = lang === 'he';
  const [copiedLink, setCopiedLink] = useState(false);
  const [referralNonce, setReferralNonce] = useState(1);
  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    business.servicesMenu[0]?.id || ''
  );
  const [showAvailabilityEditor, setShowAvailabilityEditor] = useState(false);
  const [draftDays, setDraftDays] = useState<number[]>(() =>
    business.availableDays?.length ? business.availableDays : [0, 1, 2, 3, 4, 5]
  );
  const [draftAvailability, setDraftAvailability] = useState<AvailabilityConfig>(() =>
    resolveAvailabilityConfig(business)
  );
  const [draftLegacySlots, setDraftLegacySlots] = useState<string[]>(
    () => business.timeSlots || ['09:00', '11:00', '15:00', '17:00']
  );
  const [savedAvailabilityToast, setSavedAvailabilityToast] = useState(false);

  useEffect(() => {
    setDraftDays(business.availableDays?.length ? business.availableDays : [0, 1, 2, 3, 4, 5]);
    setDraftAvailability(resolveAvailabilityConfig(business));
    setDraftLegacySlots(business.timeSlots || ['09:00', '11:00', '15:00', '17:00']);
  }, [business]);

  const refCode = generateLuzReferralCode(business.id, referralNonce);
  const whatsappUrl = buildBusinessWhatsAppReferralUrl(business, refCode, defaultUserName);
  const supportsSelfBooking = hasSelfBookingAvailability(business);
  const nextSlotSummary = getNextAvailableSlotLabel(business, isHe);

  useEffect(() => {
    onTrackClick?.({
      eventType: 'business_card_click',
      targetId: business.id,
      targetTitleHe: business.businessNameHe,
      targetTitleEn: business.businessNameEn,
      targetType: 'business',
      categoryOrType: business.category,
      area: business.area,
      providerOrHostName: business.ownerNameHe,
      providerPhone: business.phone,
      metadata: { source: 'business_profile_modal' },
    });
  }, [business.id]);

  const trackProfileLead = (
    actionType: ReferralActionType,
    code: string,
    summary?: string
  ) => {
    onTrackReferral?.({
      referralCode: code,
      actionType,
      providerId: business.id,
      providerNameHe: business.businessNameHe,
      providerNameEn: business.businessNameEn,
      ownerOrHostName: business.ownerNameHe,
      providerPhone: business.phone,
      providerCategoryOrType: categoryLabel || business.category,
      area: business.area,
      providerContactLang: resolveProviderContactLang(
        business.preferredContactLang,
        business.phone,
        business.ownerNameHe
      ),
      customerName: defaultUserName || undefined,
      customerPhone: defaultUserPhone || undefined,
      serviceOrDateSummary: summary || business.specialtyHe,
    });

    const mappedEvent =
      actionType === 'whatsapp_click'
        ? 'business_whatsapp_click'
        : actionType === 'website_click'
        ? 'business_website_click'
        : 'business_card_click';

    onTrackClick?.({
      eventType: mappedEvent,
      targetId: business.id,
      targetTitleHe: business.businessNameHe,
      targetTitleEn: business.businessNameEn,
      targetType: 'business',
      categoryOrType: business.category,
      area: business.area,
      providerOrHostName: business.ownerNameHe,
      providerPhone: business.phone,
      metadata: { referralCode: code, actionType, summary, source: 'business_profile_modal' },
    });

    setReferralNonce((n) => n + 1);
  };

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?tab=businesses&biz=${business.id}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
    onTrackClick?.({
      eventType: 'share_click',
      targetId: business.id,
      targetTitleHe: business.businessNameHe,
      targetTitleEn: business.businessNameEn,
      targetType: 'business',
      categoryOrType: business.category,
      area: business.area,
      providerOrHostName: business.ownerNameHe,
      providerPhone: business.phone,
    });
  };

  const formatPrice = (srv: BusinessServiceOffer) => {
    if (srv.priceCurrency === 'FREE' || srv.priceAmount === 0) {
      return isHe ? 'כניסה חופשית' : 'Free Entry';
    }
    if (srv.priceCurrency === 'CONTACT') {
      return isHe ? 'בתיאום אישי' : 'Contact for price';
    }
    if (srv.priceCurrency === 'INR') {
      return `₹${srv.priceAmount.toLocaleString()}`;
    }
    if (srv.priceCurrency === 'ILS') {
      return `₪${srv.priceAmount.toLocaleString()}`;
    }
    return `$${srv.priceAmount.toLocaleString()}`;
  };

  const scrollToCalendlyBooking = (offerId?: string) => {
    if (offerId) setSelectedOfferId(offerId);
    const el = document.getElementById('biz-calendly-booking');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSaveAvailability = () => {
    if (!onUpdateBusiness) return;
    onUpdateBusiness({
      ...business,
      availableDays: draftDays,
      timeSlots: draftLegacySlots.length > 0 ? draftLegacySlots : business.timeSlots,
      availability: {
        ...draftAvailability,
        enabled: true,
      },
    });
    setSavedAvailabilityToast(true);
    setTimeout(() => {
      setSavedAvailabilityToast(false);
      setShowAvailabilityEditor(false);
    }, 1400);
  };

  // Google Maps search query or exact mapUrl
  const mapsSearchQuery = encodeURIComponent(
    `${business.businessNameEn}, ${business.locationDetailsEn || business.area}, Goa`
  );
  const mapsUrl = business.mapUrl || `https://www.google.com/maps/search/?api=1&query=${mapsSearchQuery}`;
  const hasDirectPhone = business.phone.replace(/[^0-9]/g, '').length >= 7;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-sand-50 rounded-3xl border border-sand-300 shadow-2xl overflow-hidden my-6 animate-reveal max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Top Bar */}
        <div className="bg-canopy-900 text-sand-50 px-5 py-3.5 flex items-center justify-between border-b border-canopy-800 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-semibold text-sand-100">
              {isHe ? 'דף עסק רשמי ב-LUZ Goa' : 'Official LUZ Goa Business Page'}
            </span>
            <span className="hidden sm:inline text-canopy-400">•</span>
            <span className="hidden sm:inline text-ochre-400 font-mono">
              #{business.id.replace('prod-biz-', '').toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="px-3 py-1.5 rounded-full bg-canopy-800 text-sand-200 hover:bg-canopy-700 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title={isHe ? 'העתק קישור לדף העסק' : 'Copy link'}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copiedLink ? (isHe ? 'הקישור הועתק!' : 'Copied!') : isHe ? 'שיתוף' : 'Share'}</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-canopy-800 text-sand-100 hover:bg-canopy-700 flex items-center justify-center transition-colors"
              aria-label={isHe ? 'סגירה' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 space-y-6">
          {/* Hero Banner with Atmospheric Photo */}
          <div className="relative h-64 sm:h-80 bg-paper-2 overflow-hidden">
            <img
              src={business.imageUrl}
              alt={isHe ? business.businessNameHe : business.businessNameEn}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-canopy-950 via-canopy-950/40 to-transparent" />

            {/* Badges on Top of Photo */}
            <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-2">
              <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/95 text-canopy-950 shadow-md backdrop-blur-sm flex items-center gap-1.5">
                <TreePine className="w-3.5 h-3.5 text-accent" />
                <span>{categoryLabel || (isHe ? business.specialtyHe : business.specialtyEn)}</span>
              </span>

              <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/95 text-canopy-950 shadow-md backdrop-blur-sm flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-accent" />
                <span>{business.area}</span>
              </span>
            </div>

            {/* Hero Title & Subtitle in Photo */}
            <div className="absolute bottom-5 inset-x-5 text-sand-50 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ochre-500/20 text-ochre-300 border border-ochre-500/30 text-xs font-semibold backdrop-blur-md">
                <ShieldCheck className="w-3.5 h-3.5 text-ochre-400" />
                <span>{isHe ? 'ספק מאומת בקהילת דרום גואה' : 'Verified South Goa Partner'}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white drop-shadow-md leading-tight">
                {isHe ? business.businessNameHe : business.businessNameEn}
              </h1>
              <p className="text-sand-200 text-xs sm:text-sm font-medium drop-shadow">
                {isHe ? business.specialtyHe : business.specialtyEn}
              </p>
            </div>
          </div>

          {/* Quick Action Bar (Direct Contact on Mobile) */}
          <div className="px-5">
            <div className="bg-white rounded-2xl border border-sand-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {hasDirectPhone && whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    onClick={() => trackProfileLead('whatsapp_click', refCode)}
                    target="_blank"
                    rel="noreferrer"
                    className="hallmark-btn-primary !py-2.5 !px-5 text-sm font-bold flex items-center gap-2 shadow-sm"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>{isHe ? 'הודעת וואטסאפ ישירה' : 'WhatsApp Us Directly'}</span>
                  </a>
                )}

                {business.whatsappGroupUrl && (
                  <a
                    href={business.whatsappGroupUrl}
                    onClick={() => trackProfileLead('whatsapp_group_click', refCode)}
                    target="_blank"
                    rel="noreferrer"
                    className={`${
                      !hasDirectPhone ? 'hallmark-btn-primary' : 'hallmark-btn-secondary'
                    } !py-2.5 !px-4 text-sm font-bold flex items-center gap-2 shadow-sm`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>{isHe ? 'לקבוצת הוואטסאפ' : 'WhatsApp Group'}</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onBookBusinessSlot && supportsSelfBooking
                      ? scrollToCalendlyBooking()
                      : onBookSlot(business)
                  }
                  className="hallmark-btn-secondary !py-2.5 !px-4 text-sm font-semibold flex items-center gap-1.5"
                >
                  <Calendar className="w-4 h-4 text-accent" />
                  <span>{isHe ? 'תיאום תור / מקום' : 'Book a Slot'}</span>
                </button>

                {onUpdateBusiness && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAvailabilityEditor((prev) => !prev);
                      scrollToCalendlyBooking();
                    }}
                    className={`!py-2.5 !px-3.5 text-xs font-semibold rounded-xl border flex items-center gap-1.5 transition-colors ${
                      showAvailabilityEditor
                        ? 'bg-canopy-900 text-sand-50 border-canopy-900'
                        : 'bg-sand-50 text-canopy-800 border-sand-300 hover:border-canopy-600'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{isHe ? 'הגדרות זמינות (ספק)' : 'Manage Availability'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-ink-2">
                {hasDirectPhone && (
                  <a
                    href={`tel:${business.phone}`}
                    onClick={() =>
                      onTrackClick?.({
                        eventType: 'business_whatsapp_click',
                        targetId: business.id,
                        targetTitleHe: business.businessNameHe,
                        targetTitleEn: business.businessNameEn,
                        targetType: 'business',
                        categoryOrType: business.category,
                        area: business.area,
                        providerOrHostName: business.ownerNameHe,
                        providerPhone: business.phone,
                        metadata: { method: 'tel_call', source: 'business_profile_modal' },
                      })
                    }
                    className="p-2.5 rounded-xl border border-sand-300 bg-sand-50 text-ink hover:text-accent hover:border-accent transition-colors"
                    title={isHe ? 'שיחה טלפונית' : 'Call'}
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                )}
                <a
                  href={mapsUrl}
                  onClick={() =>
                    onTrackClick?.({
                      eventType: 'map_click',
                      targetId: business.id,
                      targetTitleHe: business.businessNameHe,
                      targetTitleEn: business.businessNameEn,
                      targetType: 'business',
                      categoryOrType: business.category,
                      area: business.area,
                      providerOrHostName: business.ownerNameHe,
                      providerPhone: business.phone,
                      metadata: { source: 'business_profile_modal' },
                    })
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="p-2.5 rounded-xl border border-sand-300 bg-sand-50 text-ink hover:text-accent hover:border-accent transition-colors"
                  title={isHe ? 'פתיחת מיקום ב-Google Maps' : 'Open in Google Maps'}
                >
                  <MapPin className="w-4 h-4" />
                </a>
                {business.instagramHandle && (
                  <a
                    href={`https://instagram.com/${business.instagramHandle}`}
                    onClick={() =>
                      trackProfileLead('instagram_click', refCode, `@${business.instagramHandle}`)
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="p-2.5 rounded-xl border border-sand-300 bg-sand-50 text-ink hover:text-accent hover:border-accent transition-colors"
                    title={isHe ? 'אינסטגרם' : 'Instagram'}
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                )}
                {business.websiteUrl && (
                  <a
                    href={appendLuzAttributionParams(business.websiteUrl, refCode)}
                    onClick={() => trackProfileLead('website_click', refCode, business.websiteUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2.5 rounded-xl border border-sand-300 bg-sand-50 text-ink hover:text-accent hover:border-accent transition-colors"
                    title={isHe ? 'אתר רשמי' : 'Official Website'}
                  >
                    <Globe className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* LIVE CALENDLY SELF-BOOKING & AVAILABILITY SECTION */}
          {(supportsSelfBooking || showAvailabilityEditor) && (
            <div id="biz-calendly-booking" className="px-5 space-y-3 scroll-mt-20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-canopy-950 flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-accent" />
                    <span>
                      {isHe
                        ? 'יומן זמינות ותיאום עצמאי מיידי'
                        : 'Live Availability & Instant Self-Booking'}
                    </span>
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    {isHe
                      ? 'בחרו שירות, יום פנוי ושעה מדויקת — השעה ננעלת אוטומטית ביומן הספק'
                      : 'Pick a service, open day, and exact time slot — locked automatically in real time'}
                  </p>
                </div>

                {nextSlotSummary && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>{nextSlotSummary.label}</span>
                  </span>
                )}
              </div>

              {showAvailabilityEditor && onUpdateBusiness && (
                <div className="bg-white rounded-2xl border-2 border-canopy-700/30 p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-canopy-900">
                      {isHe
                        ? `הגדרת חלונות זמינות — ${business.businessNameHe}`
                        : `Configure Availability — ${business.businessNameEn}`}
                      {isAdmin && (
                        <span className="ms-2 px-2 py-0.5 rounded-full bg-canopy-100 text-canopy-800 text-[10px]">
                          Admin
                        </span>
                      )}
                    </div>
                  </div>
                  <AvailabilityConfigurator
                    lang={lang}
                    availableDays={draftDays}
                    availability={draftAvailability}
                    onChange={(nextDays, nextAvail, nextLegacy) => {
                      setDraftDays(nextDays);
                      setDraftAvailability(nextAvail);
                      setDraftLegacySlots(nextLegacy);
                    }}
                  />
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {savedAvailabilityToast && (
                      <span className="text-xs font-semibold text-emerald-700">
                        {isHe ? 'הזמינות נשמרה ועודכנה בדף העסק ✓' : 'Availability saved ✓'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowAvailabilityEditor(false)}
                      className="px-3.5 py-2 rounded-xl text-xs font-medium text-canopy-700 hover:bg-sand-100"
                    >
                      {isHe ? 'סגירה' : 'Close'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAvailability}
                      className="px-4 py-2 rounded-xl bg-canopy-900 text-sand-50 text-xs font-semibold hover:bg-canopy-800"
                    >
                      {isHe ? 'שמירת זמינות ביומן העסק' : 'Save Availability'}
                    </button>
                  </div>
                </div>
              )}

              {supportsSelfBooking && onBookBusinessSlot && (
                <div className="bg-white rounded-2xl border border-sand-200 p-4 sm:p-5 shadow-sm">
                  <CalendlySlotPicker
                    lang={lang}
                    itemTitleHe={business.businessNameHe}
                    itemTitleEn={business.businessNameEn}
                    locationHe={business.locationDetailsHe}
                    locationEn={business.locationDetailsEn}
                    availableDays={business.availableDays}
                    timeSlots={business.timeSlots}
                    bookedSlots={business.bookedSlots}
                    availability={business.availability}
                    servicesMenu={business.servicesMenu}
                    defaultServiceOfferId={selectedOfferId}
                    defaultUserName={defaultUserName}
                    defaultUserPhone={defaultUserPhone}
                    onConfirmSlotBooking={({
                      selectedDate,
                      selectedSlot,
                      selectedServiceOffer,
                      customerName,
                      customerPhone,
                      notes,
                      referralCode,
                    }) => {
                      const matchedOffer = business.servicesMenu.find(
                        (s) =>
                          s.nameHe === selectedServiceOffer ||
                          s.nameEn === selectedServiceOffer ||
                          s.id === selectedOfferId
                      );
                      const titleHe = `${business.businessNameHe}${
                        matchedOffer ? ` — ${matchedOffer.nameHe}` : ''
                      }`;
                      const titleEn = `${business.businessNameEn}${
                        matchedOffer ? ` — ${matchedOffer.nameEn}` : ''
                      }`;
                      const resolvedRef = referralCode || createBookingReferralCode();

                      onBookBusinessSlot(business.id, {
                        referralCode: resolvedRef,
                        entityId: business.id,
                        entityTitleHe: titleHe,
                        entityTitleEn: titleEn,
                        entityType: 'business',
                        customerName,
                        customerPhone,
                        participantsCount: 1,
                        selectedDate,
                        selectedSlot,
                        selectedServiceOffer: isHe
                          ? matchedOffer?.nameHe || selectedServiceOffer
                          : matchedOffer?.nameEn || selectedServiceOffer,
                        totalPrice: matchedOffer?.priceAmount || 0,
                        currency: matchedOffer?.priceCurrency || 'INR',
                        reminderChannel: 'both',
                        notes,
                      });

                      trackProfileLead(
                        'whatsapp_click',
                        resolvedRef,
                        `${matchedOffer?.nameHe || business.specialtyHe} | ${selectedDate} ${selectedSlot}`
                      );

                      return {
                        whatsappUrl: buildBusinessBookingConfirmationWaUrl(business, {
                          referralCode: resolvedRef,
                          serviceNameHe: matchedOffer?.nameHe || business.specialtyHe,
                          serviceNameEn: matchedOffer?.nameEn || business.specialtyEn,
                          selectedDate,
                          selectedSlot,
                          customerName,
                          customerPhone,
                        }),
                      };
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* About Section */}
          <div className="px-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-canopy-950 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-accent" />
              <span>{isHe ? 'על המקום והחוויה' : 'About the Experience'}</span>
            </h2>
            <div className="bg-white rounded-2xl border border-sand-200 p-5 space-y-3 text-sm text-ink-2 leading-relaxed">
              <p>{isHe ? business.bioHe : business.bioEn}</p>
              {business.homeVisitAvailable && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isHe ? 'שירות עד הבית / מקום האירוח שלכם זמין' : 'Home visits and on-site delivery available'}</span>
                </div>
              )}
            </div>
          </div>

          {/* Services Menu & Experiences */}
          <div className="px-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-canopy-950 flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-accent" />
                <span>{isHe ? 'תפריט, חוויות ושירותים' : 'Menu, Experiences & Rates'}</span>
              </h2>
              <span className="text-xs text-muted">
                {business.servicesMenu.length} {isHe ? 'שירותים פעילים' : 'services'}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {business.servicesMenu.map((srv) => (
                <div
                  key={srv.id}
                  className="bg-white rounded-2xl border border-sand-200 p-4 hover:border-accent hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="space-y-1.5 mb-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-canopy-950 text-sm leading-snug">
                        {isHe ? srv.nameHe : srv.nameEn}
                      </h3>
                      <span className="px-2.5 py-1 rounded-lg bg-sand-100 text-canopy-900 font-bold text-xs shrink-0 tabular-nums">
                        {formatPrice(srv)}
                      </span>
                    </div>
                    {srv.durationMinutes && (
                      <div className="text-xs text-muted flex items-center gap-1">
                        <Clock className="w-3 h-3 text-accent" />
                        <span>
                          {srv.durationMinutes >= 60
                            ? `${Math.floor(srv.durationMinutes / 60)} ${isHe ? 'שעות' : 'hrs'}${
                                srv.durationMinutes % 60 ? ` ${srv.durationMinutes % 60} ${isHe ? 'דק׳' : 'min'}` : ''
                              }`
                            : `${srv.durationMinutes} ${isHe ? 'דקות' : 'min'}`}
                        </span>
                      </div>
                    )}
                    {(isHe ? srv.descriptionHe : srv.descriptionEn) && (
                      <p className="text-xs text-ink-2 leading-relaxed">
                        {isHe ? srv.descriptionHe : srv.descriptionEn}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5 mt-auto">
                    {(supportsSelfBooking || !onBookBusinessSlot) && (
                      <button
                        type="button"
                        onClick={() =>
                          onBookBusinessSlot && supportsSelfBooking
                            ? scrollToCalendlyBooking(srv.id)
                            : onBookSlot(business, srv.id)
                        }
                        className="hallmark-btn-primary !py-2 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 w-full"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{isHe ? 'בחירת תאריך ושעה לסשיין זה' : 'Book This Session Type'}</span>
                      </button>
                    )}

                    {(hasDirectPhone || business.whatsappGroupUrl) && whatsappUrl && (
                      <a
                        href={
                          hasDirectPhone
                            ? buildBusinessWhatsAppReferralUrl(
                                business,
                                refCode,
                                defaultUserName,
                                isHe ? srv.nameHe : srv.nameEn
                              )
                            : business.whatsappGroupUrl
                        }
                        onClick={() =>
                          trackProfileLead(
                            hasDirectPhone ? 'whatsapp_click' : 'whatsapp_group_click',
                            refCode,
                            isHe ? srv.nameHe : srv.nameEn
                          )
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="hallmark-btn-secondary !py-2 !px-3 text-xs font-semibold flex items-center justify-center gap-1.5 w-full"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-accent" />
                        <span>
                          {hasDirectPhone
                            ? isHe
                              ? 'בירור או הזמנה בוואטסאפ'
                              : 'Inquire on WhatsApp'
                            : isHe
                            ? 'שאלות והצטרפות בקבוצת הוואטסאפ'
                            : 'Ask in WhatsApp Group'}
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Related Events & Weekly Classes Hosted by This Business */}
          {(relatedEvents.length > 0 || onAddEventForBusiness) && (
            <div className="px-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-display text-xl font-bold text-canopy-950 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-accent" />
                  <span>
                    {isHe ? 'אירועים, סדנאות ומפגשים של העסק' : 'Events & Weekly Classes by This Business'}
                  </span>
                </h2>

                {onAddEventForBusiness && (
                  <button
                    type="button"
                    onClick={() => onAddEventForBusiness(business)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-accent/90 transition-all shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isHe ? 'הוספת אירוע / סדנה לעסק' : '+ Add Event / Class'}</span>
                  </button>
                )}
              </div>

              {relatedEvents.length === 0 ? (
                <div className="bg-sand-50 rounded-2xl border border-dashed border-sand-300 p-5 text-center text-xs text-muted">
                  {isHe
                    ? 'טרם נוספו אירועים או שיעורים שבועיים לעסק זה. לחצו למעלה כדי להוסיף!'
                    : 'No upcoming classes or workshops listed yet. Click "+ Add Event / Class" above to add your schedule!'}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {relatedEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="bg-white rounded-2xl border border-sand-200 p-4 hover:border-accent hover:shadow-md transition-all flex gap-3.5 items-center justify-between group"
                    >
                      <div
                        onClick={() => onSelectEvent?.(evt)}
                        className="min-w-0 flex-1 flex gap-3.5 items-center cursor-pointer"
                      >
                        <img
                          src={evt.imageUrl}
                          alt={isHe ? evt.titleHe : evt.titleEn}
                          className="w-16 h-16 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-accent">
                            {evt.date || (isHe ? 'מפגש קבוע בלו״ז' : 'Weekly Schedule')} · {evt.startTime}
                            {evt.endTime ? `–${evt.endTime}` : ''}
                          </div>
                          <div className="font-bold text-canopy-950 text-sm truncate">
                            {isHe ? evt.titleHe : evt.titleEn}
                          </div>
                          <div className="text-xs text-muted truncate">
                            {evt.priceAmount === 0
                              ? isHe
                                ? 'תרומה / חינם'
                                : 'Free / Donation'
                              : `₹${evt.priceAmount}`}{' '}
                            · {evt.area}
                          </div>
                        </div>
                      </div>

                      {onEditEvent && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditEvent(evt);
                          }}
                          title={isHe ? 'עריכת פרטי אירוע (ספק)' : 'Edit Event Details (Host)'}
                          className="p-2 rounded-xl bg-sand-100 hover:bg-canopy-900 hover:text-sand-50 text-canopy-800 transition-colors shrink-0"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Location & Opening Hours Card */}
          <div className="px-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-canopy-950 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-accent" />
              <span>{isHe ? 'מיקום ושעות פעילות' : 'Location & Hours'}</span>
            </h2>

            <div className="bg-white rounded-2xl border border-sand-200 p-5 grid gap-4 sm:grid-cols-2 text-xs sm:text-sm">
              <div className="space-y-2">
                <div className="font-semibold text-canopy-950 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-accent" />
                  <span>{isHe ? 'זמני פעילות' : 'Schedule & Hours'}</span>
                </div>
                <p className="text-ink-2">
                  {isHe
                    ? business.operatingHoursHe ||
                      'בתיאום מראש לפי החלונות הפנויים ביומן שלמעלה'
                    : business.operatingHoursEn ||
                      'Scheduled sessions & appointments — see live calendar above'}
                </p>
                {(isHe ? business.operatingNotesHe : business.operatingNotesEn) && (
                  <div className="text-xs text-muted">
                    {isHe ? business.operatingNotesHe : business.operatingNotesEn}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-canopy-950 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-accent" />
                  <span>{isHe ? 'מיקום בגואה' : 'Location in Goa'}</span>
                </div>
                <p className="text-ink-2">
                  {isHe ? business.locationDetailsHe : business.locationDetailsEn}
                </p>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-accent hover:underline pt-1"
                >
                  <span>{isHe ? 'פתיחת ניווט ישיר ב-Google Maps' : 'Get Directions in Google Maps'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Amenities & Space Features (shown for eco-spaces & hospitality) */}
          {business.category === 'spaces_cafes' && (
            <div className="px-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-canopy-950 flex items-center gap-2">
                <TreePine className="w-4 h-4 text-accent" />
                <span>{isHe ? 'מאפייני המרחב והשירותים' : 'Space Features & Amenities'}</span>
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-sand-100 rounded-xl p-3 text-center space-y-1">
                  <Wifi className="w-4 h-4 text-accent mx-auto" />
                  <div className="text-xs font-semibold text-canopy-950">
                    {isHe ? 'אינטרנט סיבים מהיר' : 'Fiber High-Speed WiFi'}
                  </div>
                </div>
                <div className="bg-sand-100 rounded-xl p-3 text-center space-y-1">
                  <UtensilsCrossed className="w-4 h-4 text-accent mx-auto" />
                  <div className="text-xs font-semibold text-canopy-950">
                    {isHe ? 'מטבח אורגני וטאבון' : 'Organic Farm-to-Table'}
                  </div>
                </div>
                <div className="bg-sand-100 rounded-xl p-3 text-center space-y-1">
                  <TreePine className="w-4 h-4 text-accent mx-auto" />
                  <div className="text-xs font-semibold text-canopy-950">
                    {isHe ? 'שאלה פתוחה בטבע' : 'Open-Air Yoga Shala'}
                  </div>
                </div>
                <div className="bg-sand-100 rounded-xl p-3 text-center space-y-1">
                  <Car className="w-4 h-4 text-accent mx-auto" />
                  <div className="text-xs font-semibold text-canopy-950">
                    {isHe ? 'חניה מסודרת' : 'Parking Available'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Optional Official Flyer / Poster View */}
          {business.posterUrl && (
            <div className="px-5 space-y-2 pb-6">
              <h2 className="font-display text-lg font-bold text-canopy-950 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent" />
                <span>{isHe ? 'פלייר / הזמנה רשמית' : 'Official Flyer & Poster'}</span>
              </h2>
              <div className="bg-white rounded-2xl border border-sand-200 p-3 flex justify-center">
                <img
                  src={business.posterUrl}
                  alt={isHe ? business.businessNameHe : business.businessNameEn}
                  className="max-h-[460px] w-auto rounded-xl object-contain shadow-sm"
                  loading="lazy"
                />
              </div>
            </div>
          )}

          {business.id.includes('the-mount') && (
            <div className="px-5 pb-6">
              <div className="rounded-2xl bg-gradient-to-r from-canopy-950 via-canopy-900 to-canopy-950 p-6 text-sand-50 border border-ochre-500/30 shadow-lg space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-ochre-400 text-canopy-950 font-bold text-xs">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isHe ? 'היתרון של LUZ לעסקים מקומיים בגואה' : 'Why Local Businesses Love LUZ'}</span>
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  {isHe
                    ? 'אין צורך באתר אינטרנט יקר — דף עסק חי ב-5 דקות'
                    : 'No expensive website needed — Live business presence in 5 minutes'}
                </h3>
                <p className="text-sand-200 text-xs sm:text-sm leading-relaxed">
                  {isHe
                    ? 'כל עסק, מטפל, מתחם אירוח או מסעדה בדרום גואה מקבלים נוכחות דיגיטלית מלאה: תפריט שירותים, מחירים, תמונות, מיקום ב-Google Maps ופניות ישירות לוואטסאפ ללא עמלות הקמה.'
                    : 'Every venue, practitioner, and cafe in South Goa gets a complete digital profile: services, menu, rates, Google Maps directions, and direct WhatsApp leads without any setup hassle.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
