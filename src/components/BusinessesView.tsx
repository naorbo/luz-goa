import React, { useState, useMemo } from 'react';
import {
  Search,
  MapPin,
  MessageSquare,
  Calendar,
  Clock,
  CheckCircle2,
  Plus,
  HeartPulse,
  Sparkles,
  Palette,
  Dumbbell,
  UtensilsCrossed,
  GraduationCap,
  Car,
  Briefcase,
  Home,
  X,
  Download,
  ExternalLink,
  FlaskConical,
  Globe,
  Users,
  TreePine,
  Eye,
} from 'lucide-react';
import {
  CommunityBusiness,
  BusinessCategory,
  BusinessServiceOffer,
  GoaArea,
  Language,
  AppEnvironment,
  AvailabilityConfig,
  BookingRecord,
  LeadReferralEvent,
  ReferralActionType,
  ClickAnalyticsEvent,
  LuzEntity,
} from '../types/luz';
import {
  buildBusinessBookingConfirmationWaUrl,
  buildBusinessWhatsAppReferralUrl,
  createBookingReferralCode,
  generateLuzReferralCode,
  resolveProviderContactLang,
} from '../utils/referralAndAlerts';
import {
  getNextAvailableSlotLabel,
  getTodayIstDateStr,
  hasSelfBookingAvailability,
} from '../utils/availabilityEngine';
import { BusinessProfileModal } from './BusinessProfileModal';
import { CalendlySlotPicker } from './CalendlySlotPicker';
import { AvailabilityConfigurator } from './AvailabilityConfigurator';
import { hasDedicatedLandingPage } from '../utils/billingPlans';

interface BusinessesViewProps {
  businesses: CommunityBusiness[];
  entities?: LuzEntity[];
  lang: Language;
  appEnv: AppEnvironment;
  isAdmin?: boolean;
  authorizedBusinessId?: string | null;
  defaultUserName: string;
  defaultUserPhone: string;
  onAddBusiness: (biz: CommunityBusiness) => void;
  onUpdateBusiness?: (biz: CommunityBusiness) => void;
  onBookBusinessSlot: (
    businessId: string,
    booking: Omit<BookingRecord, 'id' | 'createdAt' | 'status'>
  ) => void;
  onTrackReferral: (
    event: Omit<LeadReferralEvent, 'id' | 'createdAt' | 'channelsDispatched' | 'environment'>
  ) => void;
  onSwitchToTest: () => void;
  onTrackClick?: (
    event: Omit<ClickAnalyticsEvent, 'id' | 'sessionId' | 'timestamp' | 'environment'>
  ) => void;
  onSelectEntity?: (entity: LuzEntity) => void;
  onEditEvent?: (entity: LuzEntity) => void;
  onAddEventForBusiness?: (business: CommunityBusiness) => void;
  onOpenBusinessStudio?: () => void;
}

export const BUSINESS_CATEGORIES: Array<{
  id: BusinessCategory;
  labelHe: string;
  labelEn: string;
  examplesHe: string;
  examplesEn: string;
  icon: React.ElementType;
}> = [
  {
    id: 'spaces_cafes',
    labelHe: 'מתחמי אירוח, בתי קפה ויוגה',
    labelEn: 'Eco-Resorts, Cafes & Shalas',
    examplesHe: 'The Mount, סוכה, שאלה פתוחה, בקתות',
    examplesEn: 'The Mount, Yoga Shalas, Cafes, Eco-Stay',
    icon: TreePine,
  },
  {
    id: 'body_therapy',
    labelHe: 'טיפולי גוף, מים ונשימה',
    labelEn: 'Bodywork & Healing',
    examplesHe: 'ריברסינג, טיפול במים, עיסוי, סאונד',
    examplesEn: 'Rebirthing, Water Therapy, Massage',
    icon: HeartPulse,
  },
  {
    id: 'beauty_cosmetics',
    labelHe: 'קוסמטיקה, שיער ורוקחות',
    labelEn: 'Beauty, Hair & Botanicals',
    examplesHe: 'תספורות טבעיות, ראסטות, ארומתרפיה',
    examplesEn: 'Natural Haircuts, Dreadlocks, Cosmetics',
    icon: Sparkles,
  },
  {
    id: 'tattoo_art',
    labelHe: 'אומנות, יצירה וקעקועים',
    labelEn: 'Art, Therapy & Tattoo',
    examplesHe: 'טיפול באומנות, הדפס בוטני, איור',
    examplesEn: 'Art Therapy, Botanical Print, Tattoo',
    icon: Palette,
  },
  {
    id: 'fitness_martial',
    labelHe: 'ספורט, פילאטיס ושחייה',
    labelEn: 'Fitness, Pilates & Swim',
    examplesHe: 'פילאטיס, פלדנקרייז, שחייה, כוח',
    examplesEn: 'Pilates, Feldenkrais, Swim, Boxing',
    icon: Dumbbell,
  },
  {
    id: 'food_culinary',
    labelHe: 'אוכל ביתי, מאפים ומשלוחים',
    labelEn: 'Home Food & Delivery',
    examplesHe: 'טאלי, חלות לשבת, ג׳חנון, ירקן',
    examplesEn: 'Mama Thali, Challah, Jachnun, Produce',
    icon: UtensilsCrossed,
  },
  {
    id: 'kids_education',
    labelHe: 'חינוך, ילדים והוראה',
    labelEn: 'Kids, Dance & Tutoring',
    examplesHe: 'נאראניה, מחול, ליווי הורים, מורה פרטי',
    examplesEn: 'Narania, Kids Dance, Parenting, Tutor',
    icon: GraduationCap,
  },
  {
    id: 'transport_local',
    labelHe: 'מוניות וריקשות מקומיות',
    labelEn: 'Taxis & Auto-Rickshaws',
    examplesHe: 'טאנווי מונית, דאיה, אניל, גורו',
    examplesEn: 'Tanvi Taxi, Daya, Anil, Guru',
    icon: Car,
  },
  {
    id: 'pro_services',
    labelHe: 'ויזות, עיצוב ושירותים',
    labelEn: 'Visas, Design & Pro',
    examplesHe: 'ליאת ויזות וטיסות, עיצוב ספרים',
    examplesEn: 'Visas & Flights, Book & Digital Design',
    icon: Briefcase,
  },
];

export const BusinessesView: React.FC<BusinessesViewProps> = ({
  businesses,
  entities = [],
  lang,
  appEnv,
  isAdmin = false,
  authorizedBusinessId = null,
  defaultUserName,
  defaultUserPhone,
  onAddBusiness,
  onUpdateBusiness,
  onBookBusinessSlot,
  onTrackReferral,
  onSwitchToTest,
  onTrackClick,
  onSelectEntity,
  onEditEvent,
  onAddEventForBusiness,
  onOpenBusinessStudio,
}) => {
  const isHe = lang === 'he';

  const [selectedCategory, setSelectedCategory] = useState<BusinessCategory | 'all'>('all');
  const [selectedArea, setSelectedArea] = useState<GoaArea | 'all'>('all');
  const [onlyHomeVisit, setOnlyHomeVisit] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [referralNonce, setReferralNonce] = useState<number>(() => Math.floor(Math.random() * 9000) + 1000);

  // Modal states
  const [activeBusiness, setActiveBusiness] = useState<CommunityBusiness | null>(null);
  const [profileBusiness, setProfileBusiness] = useState<CommunityBusiness | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const liveActiveBusiness = useMemo(
    () =>
      activeBusiness
        ? businesses.find((b) => b.id === activeBusiness.id) || activeBusiness
        : null,
    [activeBusiness, businesses]
  );

  const liveProfileBusiness = useMemo(
    () =>
      profileBusiness
        ? businesses.find((b) => b.id === profileBusiness.id) || profileBusiness
        : null,
    [profileBusiness, businesses]
  );

  // Deep Link support (?biz=prod-biz-the-mount-canacona or ?biz=mount)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const bizId = params.get('biz') || params.get('business');
    if (bizId) {
      const match = businesses.find(
        (b) =>
          b.id === bizId ||
          b.id.toLowerCase().includes(bizId.toLowerCase()) ||
          b.businessNameEn.toLowerCase().includes(bizId.toLowerCase())
      );
      if (
        match &&
        (hasDedicatedLandingPage(match) ||
          isAdmin ||
          (authorizedBusinessId && match.id === authorizedBusinessId))
      ) {
        setProfileBusiness(match);
      }
    }
  }, [businesses, isAdmin, authorizedBusinessId]);

  // Booking inside Business Modal
  const [selectedOfferId, setSelectedOfferId] = useState<string>('');

  // New Business Form State
  const [newCategory, setNewCategory] = useState<BusinessCategory>('body_therapy');
  const [newSpecialtyHe, setNewSpecialtyHe] = useState('');
  const [newBusinessNameHe, setNewBusinessNameHe] = useState('');
  const [newOwnerNameHe, setNewOwnerNameHe] = useState('');
  const [newBioHe, setNewBioHe] = useState('');
  const [newArea, setNewArea] = useState<GoaArea>('Colomb');
  const [newLocationHe, setNewLocationHe] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newInstagram, setNewInstagram] = useState('');
  const [newHomeVisit, setNewHomeVisit] = useState(false);
  const [newServiceTitle, setNewServiceTitle] = useState('');
  const [newServicePrice, setNewServicePrice] = useState<number>(1500);
  const [newServiceDuration, setNewServiceDuration] = useState<number>(60);
  const [newSlotsText, setNewSlotsText] = useState('09:00, 10:15, 11:30, 15:00, 16:15, 17:30');
  const [newAvailableDays, setNewAvailableDays] = useState<number[]>([0, 1, 2, 3, 4, 5]);
  const [newAvailability, setNewAvailability] = useState<AvailabilityConfig>({
    enabled: true,
    slotDurationMinutes: 60,
    bufferMinutes: 15,
    bookingHorizonDays: 14,
    defaultWindows: [
      { start: '09:00', end: '13:00' },
      { start: '15:00', end: '19:00' },
    ],
  });

  const filteredBusinesses = useMemo(() => {
    return businesses.filter((b) => {
      if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
      if (selectedArea !== 'all' && b.area !== selectedArea) return false;
      if (onlyHomeVisit && !b.homeVisitAvailable) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          b.businessNameHe,
          b.businessNameEn,
          b.ownerNameHe,
          b.ownerNameEn,
          b.specialtyHe,
          b.specialtyEn,
          b.bioHe,
          b.bioEn,
          ...b.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [businesses, selectedCategory, selectedArea, onlyHomeVisit, searchQuery]);

  const trackBusinessLead = (
    biz: CommunityBusiness,
    actionType: ReferralActionType,
    referralCode: string,
    extra?: { customerName?: string; customerPhone?: string; summary?: string }
  ) => {
    const catMeta = BUSINESS_CATEGORIES.find((c) => c.id === biz.category);
    onTrackReferral({
      referralCode,
      actionType,
      providerId: biz.id,
      providerNameHe: biz.businessNameHe,
      providerNameEn: biz.businessNameEn,
      ownerOrHostName: biz.ownerNameHe,
      providerPhone: biz.phone,
      providerCategoryOrType: catMeta ? catMeta.labelHe : biz.category,
      area: biz.area,
      providerContactLang: resolveProviderContactLang(
        biz.preferredContactLang,
        biz.phone,
        biz.ownerNameHe
      ),
      customerName: extra?.customerName ?? (defaultUserName || undefined),
      customerPhone: extra?.customerPhone ?? (defaultUserPhone || undefined),
      serviceOrDateSummary: extra?.summary || biz.specialtyHe,
    });

    const mappedType =
      actionType === 'whatsapp_click'
        ? 'business_whatsapp_click'
        : actionType === 'slot_booking'
        ? 'business_slot_click'
        : actionType === 'website_click'
        ? 'business_website_click'
        : 'business_card_click';

    onTrackClick?.({
      eventType: mappedType,
      targetId: biz.id,
      targetTitleHe: biz.businessNameHe,
      targetTitleEn: biz.businessNameEn,
      targetType: 'business',
      categoryOrType: biz.category,
      area: biz.area,
      providerOrHostName: biz.ownerNameHe,
      providerPhone: biz.phone,
      metadata: { referralCode, ...extra },
    });

    setReferralNonce((n) => n + 1);
  };

  const openBookingForBusiness = (biz: CommunityBusiness, offerId?: string) => {
    setActiveBusiness(biz);
    setSelectedOfferId(offerId || biz.servicesMenu[0]?.id || '');

    onTrackClick?.({
      eventType: 'business_card_click',
      targetId: biz.id,
      targetTitleHe: biz.businessNameHe,
      targetTitleEn: biz.businessNameEn,
      targetType: 'business',
      categoryOrType: biz.category,
      area: biz.area,
      providerOrHostName: biz.ownerNameHe,
      providerPhone: biz.phone,
    });
  };

  const handleCreateBusiness = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultCategoryImages: Record<BusinessCategory, string> = {
      spaces_cafes: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=1000',
      body_therapy: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&q=80&w=1000',
      beauty_cosmetics: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&q=80&w=1000',
      tattoo_art: 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&q=80&w=1000',
      fitness_martial: 'https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&q=80&w=1000',
      food_culinary: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=1000',
      kids_education: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80&w=1000',
      transport_local: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&q=80&w=1000',
      pro_services: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1000',
    };

    const parsedSlots = newSlotsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const created: CommunityBusiness = {
      id: `biz-${Date.now()}`,
      category: newCategory,
      specialtyHe: newSpecialtyHe || 'בעל/ת עסק בקהילה',
      specialtyEn: newSpecialtyHe || 'Community Practitioner',
      businessNameHe: newBusinessNameHe,
      businessNameEn: newBusinessNameHe,
      ownerNameHe: newOwnerNameHe,
      ownerNameEn: newOwnerNameHe,
      bioHe: newBioHe,
      bioEn: newBioHe,
      area: newArea,
      locationDetailsHe: newLocationHe || newArea,
      locationDetailsEn: newLocationHe || newArea,
      homeVisitAvailable: newHomeVisit,
      phone: newPhone,
      instagramHandle: newInstagram || undefined,
      imageUrl: defaultCategoryImages[newCategory],
      availableDays: newAvailableDays,
      timeSlots: parsedSlots,
      availability: newAvailability,
      bookedSlots: {},
      servicesMenu: [
        {
          id: `srv-${Date.now()}`,
          nameHe: newServiceTitle || newSpecialtyHe || 'מפגש / שירות מלא',
          nameEn: newServiceTitle || newSpecialtyHe || 'Standard Session',
          durationMinutes: newAvailability.slotDurationMinutes || newServiceDuration,
          priceAmount: newServicePrice,
          priceCurrency: 'INR',
        },
      ],
      tags: [newSpecialtyHe, newArea],
      verifiedCommunityMember: true,
    };

    onAddBusiness(created);
    setShowAddModal(false);
    setNewSpecialtyHe('');
    setNewBusinessNameHe('');
    setNewOwnerNameHe('');
    setNewBioHe('');
    setNewServiceTitle('');
  };

  const getCategoryMeta = (catId: BusinessCategory) =>
    BUSINESS_CATEGORIES.find((c) => c.id === catId) || BUSINESS_CATEGORIES[0];

  const formatServiceOfferPrice = (srv: BusinessServiceOffer) => {
    if (srv.priceCurrency === 'CONTACT') {
      return isHe ? 'בתיאום בפרטי' : 'Contact via WA';
    }
    if (srv.priceCurrency === 'FREE' || srv.priceAmount === 0) {
      return isHe ? 'ללא עלות' : 'Free';
    }
    const sym = srv.priceCurrency === 'ILS' ? '₪' : srv.priceCurrency === 'USD' ? '$' : '₹';
    return `${sym}${srv.priceAmount.toLocaleString()}`;
  };

  return (
    <div className="space-y-8">
      {/* Clean Modern Section Header */}
      <section className="pt-4 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-ink">
            {isHe
              ? 'בעלי מקצוע ושירותים בקהילה'
              : 'Community Professionals & Services'}
          </h1>
          <p className="text-sm sm:text-base text-ink-2">
            {isHe
              ? 'מטפלים, אוכל ביתי, חוגי ילדים, אימונים ונהגים מומלצים בדרום גואה — עם פנייה ישירה בוואטסאפ.'
              : 'Trusted bodyworkers, home kitchens, teachers, coaches and local drivers across South Goa.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenBusinessStudio && (
            <button
              type="button"
              onClick={onOpenBusinessStudio}
              className="hallmark-btn-primary text-sm inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isHe ? 'הקמת דף נחיתה לעסק' : 'Create Business Page'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 rounded-full border border-rule-strong bg-paper hover:bg-paper-2 text-xs sm:text-sm font-bold text-ink inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{isHe ? 'רישום בסיסי בחינם' : 'Free Basic Listing'}</span>
          </button>
        </div>
      </section>

      {/* Simple, Non-Technical Filter Card */}
      <div className="hallmark-plate p-5 sm:p-6 space-y-4">
        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
              selectedCategory === 'all'
                ? 'bg-ink text-paper shadow-sm'
                : 'bg-paper-2 text-ink hover:bg-paper-3'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>{isHe ? 'הכל' : 'All'}</span>
          </button>

          {BUSINESS_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
                  active
                    ? 'bg-ink text-paper shadow-sm'
                    : 'bg-paper-2 text-ink hover:bg-paper-3'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{isHe ? cat.labelHe : cat.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Beach Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-rule">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="search"
              name="business-search"
              aria-label={isHe ? 'חיפוש בעלי מקצוע' : 'Search businesses'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isHe
                  ? 'חיפוש לפי שם או תחום (למשל: שיאצו, אוכל ביתי, מונית...)'
                  : 'Search by name or service (e.g. massage, food, taxi...)'
              }
              className="w-full ps-10 pe-4 py-2 rounded-full bg-paper border border-rule-strong text-sm text-ink placeholder:text-muted"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyHomeVisit(!onlyHomeVisit)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                onlyHomeVisit
                  ? 'bg-accent text-white border-accent'
                  : 'bg-paper text-ink-2 border-rule hover:bg-paper-2'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isHe ? 'מגיע/ה עד הבית' : 'Home Visits'}</span>
            </button>

            <div className="inline-flex items-center gap-1.5 bg-paper border border-rule rounded-full px-3.5 py-1.5 text-xs">
              <MapPin className="w-3.5 h-3.5 text-accent" />
              <select
                aria-label={isHe ? 'סינון לפי חוף' : 'Filter by beach'}
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value as any)}
                className="bg-transparent font-semibold text-ink focus:outline-none"
              >
                <option value="all">{isHe ? 'כל החופים' : 'All Beaches'}</option>
                <option value="Patnem">{isHe ? 'פטנם (Patnem)' : 'Patnem'}</option>
                <option value="Palolem">{isHe ? 'פאלולם (Palolem)' : 'Palolem'}</option>
                <option value="Colomb">{isHe ? 'קולום (Colomb)' : 'Colomb'}</option>
                <option value="Agonda">{isHe ? 'אגונדה (Agonda)' : 'Agonda'}</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* CLEAN PROD EMPTY STATE vs BUSINESS DIRECTORY CARDS */}
      {businesses.length === 0 && appEnv === 'prod' ? (
        <div className="hallmark-plate p-10 text-center max-w-2xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-paper-2 text-accent flex items-center justify-center mx-auto">
            <Briefcase className="w-6 h-6" />
          </div>
          <h3 className="font-display text-2xl font-bold text-ink">
            {isHe
              ? 'מדריך בעלי המקצוע של דרום גואה'
              : 'South Goa Practitioners Directory'}
          </h3>
          <p className="text-sm text-ink-2 leading-relaxed">
            {isHe
              ? 'הוסיפו את העסק שלכם למדריך הקהילה וקבלו פניות ישירות לוואטסאפ.'
              : 'Add your business to the community directory and receive direct WhatsApp inquiries.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="hallmark-btn-primary text-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{isHe ? 'הוספת עסק חדש' : 'Add Business'}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={onSwitchToTest}
                className="hallmark-btn-secondary text-xs"
              >
                <FlaskConical className="w-4 h-4 text-accent" />
                <span>{isHe ? 'מעבר לסביבת TEST (אדמין)' : 'Preview TEST Env (Admin)'}</span>
              </button>
            )}
          </div>
        </div>
      ) : filteredBusinesses.length === 0 ? (
        <div className="hallmark-plate p-8 text-center text-sm text-muted">
          {isHe
            ? 'לא נמצאו בעלי מקצוע התואמים את החיפוש.'
            : 'No professionals match the selected filters.'}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBusinesses.map((biz) => {
            const catMeta = getCategoryMeta(biz.category);
            const CatIcon = catMeta.icon;
            const cardRefCode = generateLuzReferralCode(biz.id, referralNonce);
            const hasLanding = hasDedicatedLandingPage(biz);
            const canSelfBook = hasSelfBookingAvailability(biz);
            const nextSlot = canSelfBook
              ? getNextAvailableSlotLabel(biz, isHe)
              : null;
            return (
              <article
                key={biz.id}
                className="hallmark-plate overflow-hidden flex flex-col justify-between hover:shadow-lg transition-all group"
              >
                <div>
                  {/* Clean Atmospheric Photo Header */}
                  <div
                    className={`relative h-44 bg-paper-2 overflow-hidden ${hasLanding ? 'cursor-pointer' : ''}`}
                    onClick={() => {
                      if (hasLanding) setProfileBusiness(biz);
                    }}
                  >
                    <img
                      src={biz.imageUrl}
                      alt={isHe ? biz.businessNameHe : biz.businessNameEn}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/95 text-ink shadow-sm inline-flex items-center gap-1.5">
                        <CatIcon className="w-3.5 h-3.5 text-accent" />
                        <span>{isHe ? catMeta.labelHe : catMeta.labelEn}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {hasLanding && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-accent text-white shadow-sm inline-flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            <span>{isHe ? 'דף עסק' : 'Profile'}</span>
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-ink shadow-sm inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-accent" />
                          <span>{biz.area}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 space-y-3">
                    <div>
                      <div className="text-xs font-semibold text-accent mb-0.5">
                        {isHe ? biz.specialtyHe : biz.specialtyEn}
                      </div>
                      <h3
                        onClick={() => {
                          if (hasLanding) setProfileBusiness(biz);
                        }}
                        className={`font-display text-xl font-bold text-ink leading-snug ${
                          hasLanding ? 'cursor-pointer hover:text-accent transition-colors' : ''
                        }`}
                      >
                        {isHe ? biz.businessNameHe : biz.businessNameEn}
                      </h3>
                      <div className="text-xs text-muted mt-0.5">
                        {isHe ? biz.ownerNameHe : biz.ownerNameEn}
                        {biz.homeVisitAvailable
                          ? isHe
                            ? ' · מגיע/ה גם עד הבית'
                            : ' · Home visits available'
                          : ''}
                      </div>
                      {nextSlot && (
                        <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>{nextSlot.label}</span>
                        </div>
                      )}
                    </div>

                    <p className="text-sm text-ink-2 leading-relaxed line-clamp-2">
                      {isHe ? biz.bioHe : biz.bioEn}
                    </p>

                    {/* Top 2 Services with Price */}
                    <div className="divide-y divide-rule border-t border-rule pt-1">
                      {biz.servicesMenu.slice(0, 2).map((srv) => (
                        <div
                          key={srv.id}
                          className="flex items-center justify-between gap-2 text-xs sm:text-sm py-2"
                        >
                          <span className="font-medium text-ink truncate">
                            {isHe ? srv.nameHe : srv.nameEn}
                          </span>
                          <span className="font-bold text-ink shrink-0">
                            {formatServiceOfferPrice(srv)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="px-5 py-4 bg-paper/60 border-t border-rule flex items-center gap-2">
                  {hasLanding && (
                    <button
                      type="button"
                      onClick={() => setProfileBusiness(biz)}
                      className="flex-1 hallmark-btn-primary text-xs sm:text-sm !py-2.5 !px-3 font-bold flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Eye className="w-4 h-4" />
                      <span>{isHe ? 'צפה בדף העסק' : 'View Page'}</span>
                    </button>
                  )}

                  {(() => {
                    const cardWaUrl = buildBusinessWhatsAppReferralUrl(
                      biz,
                      cardRefCode,
                      defaultUserName
                    );
                    if (!cardWaUrl) return null;
                    return (
                      <a
                        href={cardWaUrl}
                        onClick={() =>
                          trackBusinessLead(
                            biz,
                            biz.phone ? 'whatsapp_click' : 'whatsapp_group_click',
                            cardRefCode
                          )
                        }
                        target="_blank"
                        rel="noreferrer"
                        className={`${
                          hasLanding ? 'hallmark-btn-secondary' : 'flex-1 hallmark-btn-primary font-bold justify-center'
                        } text-xs sm:text-sm !py-2.5 !px-3 flex items-center gap-1.5`}
                        title={
                          biz.phone
                            ? isHe
                              ? 'וואטסאפ ישיר'
                              : 'WhatsApp'
                            : isHe
                            ? 'קבוצת וואטסאפ'
                            : 'WhatsApp Group'
                        }
                      >
                        <MessageSquare className={`w-4 h-4 ${hasLanding ? 'text-accent' : ''}`} />
                        <span className={hasLanding ? 'hidden sm:inline' : ''}>
                          {biz.phone
                            ? isHe
                              ? 'פנייה בוואטסאפ'
                              : 'WhatsApp'
                            : isHe
                            ? 'קבוצת וואטסאפ'
                            : 'WhatsApp Group'}
                        </span>
                      </a>
                    );
                  })()}

                  {canSelfBook && (
                    <button
                      type="button"
                      onClick={() => openBookingForBusiness(biz)}
                      className="hallmark-btn-secondary text-xs sm:text-sm !py-2.5 !px-2.5"
                      title={isHe ? 'תיאום תור' : 'Book'}
                    >
                      <Calendar className="w-4 h-4 text-accent" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* APPOINTMENT BOOKING MODAL FOR BUSINESS */}
      {liveActiveBusiness && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-canopy-950/70 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setActiveBusiness(null)}
        >
          <div
            className="w-full max-w-xl bg-sand-50 rounded-2xl border border-sand-300 overflow-hidden my-8 animate-reveal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-canopy-900 text-sand-50 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-ochre-400 font-semibold">
                  {isHe ? liveActiveBusiness.specialtyHe : liveActiveBusiness.specialtyEn}
                </div>
                <h3 className="font-display text-xl font-bold">
                  {isHe ? liveActiveBusiness.businessNameHe : liveActiveBusiness.businessNameEn}
                </h3>
              </div>
              <button
                onClick={() => setActiveBusiness(null)}
                className="w-8 h-8 rounded-full bg-canopy-800 text-sand-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              <CalendlySlotPicker
                lang={lang}
                itemTitleHe={liveActiveBusiness.businessNameHe}
                itemTitleEn={liveActiveBusiness.businessNameEn}
                locationHe={liveActiveBusiness.locationDetailsHe}
                locationEn={liveActiveBusiness.locationDetailsEn}
                availableDays={liveActiveBusiness.availableDays}
                timeSlots={liveActiveBusiness.timeSlots}
                bookedSlots={liveActiveBusiness.bookedSlots}
                availability={liveActiveBusiness.availability}
                servicesMenu={liveActiveBusiness.servicesMenu}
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
                  const matchedOffer = liveActiveBusiness.servicesMenu.find(
                    (s) =>
                      s.nameHe === selectedServiceOffer ||
                      s.nameEn === selectedServiceOffer ||
                      s.id === selectedOfferId
                  );
                  const titleHe = `${liveActiveBusiness.businessNameHe}${
                    matchedOffer ? ` — ${matchedOffer.nameHe}` : ''
                  }`;
                  const titleEn = `${liveActiveBusiness.businessNameEn}${
                    matchedOffer ? ` — ${matchedOffer.nameEn}` : ''
                  }`;
                  const resolvedRef = referralCode || createBookingReferralCode();

                  onBookBusinessSlot(liveActiveBusiness.id, {
                    referralCode: resolvedRef,
                    entityId: liveActiveBusiness.id,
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

                  trackBusinessLead(liveActiveBusiness, 'slot_booking', resolvedRef, {
                    customerName,
                    customerPhone,
                    summary: `${matchedOffer?.nameHe || liveActiveBusiness.specialtyHe} | ${selectedDate} בשעה ${selectedSlot}`,
                  });

                  return {
                    whatsappUrl: buildBusinessBookingConfirmationWaUrl(liveActiveBusiness, {
                      referralCode: resolvedRef,
                      serviceNameHe: matchedOffer?.nameHe || liveActiveBusiness.specialtyHe,
                      serviceNameEn: matchedOffer?.nameEn || liveActiveBusiness.specialtyEn,
                      selectedDate,
                      selectedSlot,
                      customerName,
                      customerPhone,
                    }),
                  };
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ADD NEW BUSINESS MODAL */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-canopy-950/70 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-sand-50 rounded-2xl border border-sand-300 overflow-hidden my-8 animate-reveal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-canopy-900 text-sand-50 px-6 py-4 flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">
                {isHe
                  ? `רישום בעל/ת עסק חדש לקהילה (${appEnv.toUpperCase()})`
                  : `Register Community Business (${appEnv.toUpperCase()})`}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full bg-canopy-800 text-sand-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBusiness} className="p-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe ? 'קטגוריית עסק' : 'Category'}
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as BusinessCategory)}
                    className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                  >
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isHe ? `${c.labelHe} (${c.examplesHe})` : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe
                      ? 'התמחות / טייטל מקצועי (למשל: מטפל שיאצו / מקעקעת)'
                      : 'Specialty Title'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newSpecialtyHe}
                    onChange={(e) => setNewSpecialtyHe(e.target.value)}
                    placeholder={
                      isHe ? 'לדוגמה: מאמן איגרוף / קוסמטיקאית' : 'e.g., Shiatsu Therapist'
                    }
                    className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe ? 'שם העסק / הסטודיו' : 'Business / Studio Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newBusinessNameHe}
                    onChange={(e) => setNewBusinessNameHe(e.target.value)}
                    className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe ? 'שם בעל/ת העסק' : 'Owner Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newOwnerNameHe}
                    onChange={(e) => setNewOwnerNameHe(e.target.value)}
                    className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe ? 'אזור בגואה' : 'Area in Goa'}
                  </label>
                  <select
                    value={newArea}
                    onChange={(e) => setNewArea(e.target.value as GoaArea)}
                    className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Colomb">Colomb (קולום)</option>
                    <option value="Patnem">Patnem (פטנם)</option>
                    <option value="Palolem">Palolem (פאלולם)</option>
                    <option value="Agonda">Agonda (אגונדה)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe ? 'טלפון וואטסאפ' : 'WhatsApp Phone'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+972-..."
                    className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-sand-100 border border-sand-300">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe ? 'שירות מרכזי במחירון' : 'Primary Service Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newServiceTitle}
                    onChange={(e) => setNewServiceTitle(e.target.value)}
                    placeholder={isHe ? 'לדוגמה: טיפול שיאצו 60 דק׳' : 'e.g., 60m Session'}
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-canopy-800 mb-1">
                    {isHe ? 'מחיר (₹ רופי)' : 'Price (₹ INR)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newServicePrice}
                    onChange={(e) => setNewServicePrice(parseInt(e.target.value, 10) || 0)}
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <AvailabilityConfigurator
                  lang={lang}
                  availableDays={newAvailableDays}
                  availability={newAvailability}
                  onChange={(nextDays, nextAvail, nextLegacy) => {
                    setNewAvailableDays(nextDays);
                    setNewAvailability(nextAvail);
                    setNewServiceDuration(nextAvail.slotDurationMinutes || 60);
                    if (nextLegacy.length > 0) {
                      setNewSlotsText(nextLegacy.join(', '));
                    }
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-canopy-800 mb-1">
                  {isHe ? 'תיאור קצר וניסיון מקצועי' : 'Bio & Experience'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={newBioHe}
                  onChange={(e) => setNewBioHe(e.target.value)}
                  className="w-full rounded-xl border border-sand-300 bg-white p-3 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-canopy-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newHomeVisit}
                    onChange={(e) => setNewHomeVisit(e.target.checked)}
                    className="rounded"
                  />
                  {isHe
                    ? 'אפשרות להגעה עד בית הלקוח בגואה'
                    : 'Available for home visits in Goa'}
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-canopy-700"
                  >
                    {isHe ? 'ביטול' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-terracotta-500 text-white text-xs font-semibold hover:bg-terracotta-600"
                  >
                    {isHe ? 'שמירה ופרסום באינדקס העסקים' : 'Publish Business'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULL BUSINESS PROFILE SHOWCASE MODAL */}
      {liveProfileBusiness && (
        <BusinessProfileModal
          business={liveProfileBusiness}
          lang={lang}
          categoryLabel={(() => {
            const meta = getCategoryMeta(liveProfileBusiness.category);
            return isHe ? meta.labelHe : meta.labelEn;
          })()}
          onClose={() => setProfileBusiness(null)}
          onBookSlot={(b, offerId) => {
            setProfileBusiness(null);
            openBookingForBusiness(b, offerId);
          }}
          onBookBusinessSlot={onBookBusinessSlot}
          onUpdateBusiness={onUpdateBusiness}
          isAdmin={isAdmin}
          defaultUserName={defaultUserName}
          defaultUserPhone={defaultUserPhone}
          onTrackReferral={onTrackReferral}
          onTrackClick={onTrackClick}
          relatedEvents={entities.filter(
            (e) =>
              e.businessId === liveProfileBusiness.id ||
              (liveProfileBusiness.id.includes('the-mount') &&
                (e.id.includes('mount') ||
                  e.tags.some((t) => t.toLowerCase().includes('mount')) ||
                  e.locationDetailsEn?.toLowerCase().includes('mount'))) ||
              e.titleEn.toLowerCase().includes(liveProfileBusiness.businessNameEn.toLowerCase().slice(0, 8))
          )}
          onSelectEvent={(evt) => {
            setProfileBusiness(null);
            onSelectEntity?.(evt);
          }}
          onEditEvent={(evt) => {
            setProfileBusiness(null);
            onEditEvent?.(evt);
          }}
          onAddEventForBusiness={(biz) => {
            setProfileBusiness(null);
            onAddEventForBusiness?.(biz);
          }}
        />
      )}
    </div>
  );
};
