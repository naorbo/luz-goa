import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  Store,
  MapPin,
  Clock,
  Calendar,
  Plus,
  Trash2,
  Eye,
  Save,
  CheckCircle2,
  MessageSquare,
  Upload,
  Image as ImageIcon,
  Globe,
  Instagram,
  Phone,
  ShieldCheck,
  Lock,
  Copy,
  ArrowLeft,
  ArrowRight,
  Sliders,
  Edit3,
  ExternalLink,
} from 'lucide-react';
import {
  CommunityBusiness,
  BusinessCategory,
  BusinessServiceOffer,
  GoaArea,
  Language,
  LuzEntity,
  AvailabilityConfig,
  EntityType,
} from '../types/luz';
import { AvailabilityConfigurator } from './AvailabilityConfigurator';
import { BusinessProfileModal } from './BusinessProfileModal';
import { resolveAvailabilityConfig } from '../utils/availabilityEngine';
import {
  hasDedicatedLandingPage,
  getBusinessQuotaStatus,
  buildBillingWhatsAppUrl,
  LANDING_PAGE_SETUP_FEE_INR,
} from '../utils/billingPlans';
import {
  enforceRateLimit,
  validateSafeImageUpload,
  sanitizeSafeUrl,
  sanitizeAndValidatePhone,
  isValidEmail,
  MAX_COMPRESSED_IMAGE_DATA_URL_LENGTH,
} from '../utils/securityGuard';

interface BusinessPageStudioViewProps {
  lang: Language;
  businesses: CommunityBusiness[];
  entities: LuzEntity[];
  authorizedBusiness?: CommunityBusiness | null;
  isSuperAdmin?: boolean;
  initialCreateNew?: boolean;
  onSaveNewBusiness: (newBiz: CommunityBusiness) => void;
  onUpdateBusiness: (updatedBiz: CommunityBusiness) => void;
  onNewLandingPageCreated?: (newBiz: CommunityBusiness) => void;
  onAddEntity: (newEntity: LuzEntity) => void;
  onUpdateEntity: (updatedEntity: LuzEntity) => void;
  onDeleteEntity: (entityId: string) => void;
  onOpenPricing?: () => void;
  onOpenFullEventsManager?: () => void;
  onBackToBusinesses?: () => void;
}

const CATEGORY_OPTIONS: Array<{
  id: BusinessCategory;
  labelHe: string;
  labelEn: string;
  defaultPhoto: string;
}> = [
  {
    id: 'body_therapy',
    labelHe: 'טיפולי גוף, מים, נשימה ורפואה משלימה',
    labelEn: 'Bodywork, Breathwork & Holistic Therapy',
    defaultPhoto:
      'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'fitness_martial',
    labelHe: 'יוגה, תנועה, פילאטיס וכושר',
    labelEn: 'Yoga, Movement, Pilates & Fitness',
    defaultPhoto:
      'https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'spaces_cafes',
    labelHe: 'מתחמי אירוח, ריזורטים ובתי קפה',
    labelEn: 'Venues, Retreats, Resorts & Cafes',
    defaultPhoto:
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'kids_education',
    labelHe: 'חינוך, חוגי ילדים ושיעורים פרטיים',
    labelEn: 'Kids Activities, Classes & Private Lessons',
    defaultPhoto:
      'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'food_culinary',
    labelHe: 'מסעדות, אוכל ביתי, מאפים ומשלוחים',
    labelEn: 'Restaurants, Home Kitchens & Bakery',
    defaultPhoto:
      'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'beauty_cosmetics',
    labelHe: 'שיער, טיפוח ורוקחות טבעית',
    labelEn: 'Hair, Beauty & Natural Cosmetics',
    defaultPhoto:
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'tattoo_art',
    labelHe: 'אומנות, יצירה, קעקועים ועיצוב',
    labelEn: 'Art, Creative Workshops & Tattoo',
    defaultPhoto:
      'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'transport_local',
    labelHe: 'מוניות, ריקשות והסעות מקומיות',
    labelEn: 'Taxis, Rickshaws & Local Transport',
    defaultPhoto:
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'pro_services',
    labelHe: 'ויזות, ייעוץ ושירותים מקצועיים',
    labelEn: 'Visas, Consulting & Pro Services',
    defaultPhoto:
      'https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=1000&q=80',
  },
];

const GOA_AREAS: GoaArea[] = ['Patnem', 'Palolem', 'Colomb', 'Agonda', 'Galgibaga'];
const DAY_NAMES_HE = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'יום שבת'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

async function compressImageFileToDataUrl(file: File, maxDimension = 840, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

type StudioStep = 'brand' | 'contact' | 'services' | 'events';

export const BusinessPageStudioView: React.FC<BusinessPageStudioViewProps> = ({
  lang,
  businesses,
  entities,
  authorizedBusiness,
  isSuperAdmin = false,
  initialCreateNew = false,
  onSaveNewBusiness,
  onUpdateBusiness,
  onNewLandingPageCreated,
  onAddEntity,
  onUpdateEntity,
  onDeleteEntity,
  onOpenPricing,
  onOpenFullEventsManager,
  onBackToBusinesses,
}) => {
  const isHe = lang === 'he';

  // Determine which business is being edited (strictly isolated for non-SuperAdmin!)
  const [selectedBizId, setSelectedBizId] = useState<string>(() => {
    if (initialCreateNew && !authorizedBusiness) return '__new__';
    if (authorizedBusiness) return authorizedBusiness.id;
    return '__new__';
  });

  useEffect(() => {
    if (authorizedBusiness && selectedBizId === '__new__' && !initialCreateNew) {
      setSelectedBizId(authorizedBusiness.id);
    }
  }, [authorizedBusiness, initialCreateNew, selectedBizId]);

  const existingBiz = useMemo(() => {
    if (selectedBizId === '__new__') return null;
    if (!isSuperAdmin) {
      return authorizedBusiness && authorizedBusiness.id === selectedBizId
        ? businesses.find((b) => b.id === authorizedBusiness.id) || authorizedBusiness
        : null;
    }
    return businesses.find((b) => b.id === selectedBizId) || authorizedBusiness || null;
  }, [selectedBizId, businesses, authorizedBusiness, isSuperAdmin]);

  const [activeStep, setActiveStep] = useState<StudioStep>('brand');
  const [stepErrors, setStepErrors] = useState<string[]>([]);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [savedLandingUrl, setSavedLandingUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Business Form State
  const [draftId, setDraftId] = useState<string>(() => existingBiz?.id || `biz-${Date.now()}`);
  const [category, setCategory] = useState<BusinessCategory>(existingBiz?.category || 'body_therapy');
  const [businessNameHe, setBusinessNameHe] = useState(existingBiz?.businessNameHe || '');
  const [businessNameEn, setBusinessNameEn] = useState(existingBiz?.businessNameEn || '');
  const [specialtyHe, setSpecialtyHe] = useState(existingBiz?.specialtyHe || '');
  const [specialtyEn, setSpecialtyEn] = useState(existingBiz?.specialtyEn || '');
  const [ownerNameHe, setOwnerNameHe] = useState(existingBiz?.ownerNameHe || '');
  const [ownerNameEn, setOwnerNameEn] = useState(existingBiz?.ownerNameEn || '');
  const [ownerEmail, setOwnerEmail] = useState(existingBiz?.ownerEmail || '');
  const [bioHe, setBioHe] = useState(existingBiz?.bioHe || '');
  const [bioEn, setBioEn] = useState(existingBiz?.bioEn || '');
  const [imageUrl, setImageUrl] = useState(
    existingBiz?.imageUrl || CATEGORY_OPTIONS[0].defaultPhoto
  );
  const [posterUrl, setPosterUrl] = useState(existingBiz?.posterUrl || '');

  // Location & Contact State
  const [area, setArea] = useState<GoaArea>(existingBiz?.area || 'Patnem');
  const [locationDetailsHe, setLocationDetailsHe] = useState(existingBiz?.locationDetailsHe || '');
  const [locationDetailsEn, setLocationDetailsEn] = useState(existingBiz?.locationDetailsEn || '');
  const [mapUrl, setMapUrl] = useState(existingBiz?.mapUrl || '');
  const [phone, setPhone] = useState(existingBiz?.phone || '');
  const [preferredContactLang, setPreferredContactLang] = useState<Language>(
    existingBiz?.preferredContactLang || 'en'
  );
  const [operatingHoursHe, setOperatingHoursHe] = useState(existingBiz?.operatingHoursHe || '');
  const [operatingHoursEn, setOperatingHoursEn] = useState(existingBiz?.operatingHoursEn || '');
  const [instagramHandle, setInstagramHandle] = useState(existingBiz?.instagramHandle || '');
  const [websiteUrl, setWebsiteUrl] = useState(existingBiz?.websiteUrl || '');
  const [whatsappGroupUrl, setWhatsappGroupUrl] = useState(existingBiz?.whatsappGroupUrl || '');
  const [homeVisitAvailable, setHomeVisitAvailable] = useState(
    existingBiz?.homeVisitAvailable || false
  );
  const [tagsInput, setTagsInput] = useState((existingBiz?.tags || []).join(', '));

  // Services Menu & Calendly State
  const [servicesMenu, setServicesMenu] = useState<BusinessServiceOffer[]>(
    existingBiz?.servicesMenu && existingBiz.servicesMenu.length > 0
      ? existingBiz.servicesMenu
      : []
  );
  const [availableDays, setAvailableDays] = useState<number[]>(
    existingBiz?.availableDays || [1, 2, 3, 4, 5]
  );
  const [timeSlots, setTimeSlots] = useState<string[]>(
    existingBiz?.timeSlots || ['09:00', '10:30', '12:00', '16:00']
  );
  const [availability, setAvailability] = useState<AvailabilityConfig>(() =>
    existingBiz
      ? resolveAvailabilityConfig(existingBiz)
      : {
          enabled: false,
          slotDurationMinutes: 60,
          bufferMinutes: 15,
          bookingHorizonDays: 14,
          minNoticeHours: 2,
          defaultWindows: [{ start: '09:00', end: '13:00' }],
          bookingMode: 'request',
        }
  );

  // Sync form when switching `existingBiz`
  useEffect(() => {
    if (existingBiz) {
      setDraftId(existingBiz.id);
      setCategory(existingBiz.category);
      setBusinessNameHe(existingBiz.businessNameHe);
      setBusinessNameEn(existingBiz.businessNameEn);
      setSpecialtyHe(existingBiz.specialtyHe);
      setSpecialtyEn(existingBiz.specialtyEn);
      setOwnerNameHe(existingBiz.ownerNameHe);
      setOwnerNameEn(existingBiz.ownerNameEn);
      setOwnerEmail(existingBiz.ownerEmail || '');
      setBioHe(existingBiz.bioHe);
      setBioEn(existingBiz.bioEn);
      setImageUrl(existingBiz.imageUrl || CATEGORY_OPTIONS[0].defaultPhoto);
      setPosterUrl(existingBiz.posterUrl || '');
      setArea(existingBiz.area);
      setLocationDetailsHe(existingBiz.locationDetailsHe);
      setLocationDetailsEn(existingBiz.locationDetailsEn);
      setMapUrl(existingBiz.mapUrl || '');
      setPhone(existingBiz.phone);
      setPreferredContactLang(existingBiz.preferredContactLang || 'en');
      setOperatingHoursHe(existingBiz.operatingHoursHe || '');
      setOperatingHoursEn(existingBiz.operatingHoursEn || '');
      setInstagramHandle(existingBiz.instagramHandle || '');
      setWebsiteUrl(existingBiz.websiteUrl || '');
      setWhatsappGroupUrl(existingBiz.whatsappGroupUrl || '');
      setHomeVisitAvailable(existingBiz.homeVisitAvailable);
      setTagsInput((existingBiz.tags || []).join(', '));
      setServicesMenu(existingBiz.servicesMenu || []);
      setAvailableDays(existingBiz.availableDays || [1, 2, 3, 4, 5]);
      setTimeSlots(existingBiz.timeSlots || []);
      setAvailability(resolveAvailabilityConfig(existingBiz));
    } else if (selectedBizId === '__new__') {
      setDraftId(`biz-${Date.now()}`);
      setCategory('body_therapy');
      setBusinessNameHe('');
      setBusinessNameEn('');
      setSpecialtyHe('');
      setSpecialtyEn('');
      setOwnerNameHe('');
      setOwnerNameEn('');
      setOwnerEmail('');
      setBioHe('');
      setBioEn('');
      setImageUrl(CATEGORY_OPTIONS[0].defaultPhoto);
      setPosterUrl('');
      setArea('Patnem');
      setLocationDetailsHe('');
      setLocationDetailsEn('');
      setMapUrl('');
      setPhone('');
      setPreferredContactLang('en');
      setOperatingHoursHe('');
      setOperatingHoursEn('');
      setInstagramHandle('');
      setWebsiteUrl('');
      setWhatsappGroupUrl('');
      setHomeVisitAvailable(false);
      setTagsInput('');
      setServicesMenu([]);
      setAvailableDays([1, 2, 3, 4, 5]);
      setTimeSlots(['09:00', '10:30', '12:00']);
      setAvailability({
        enabled: false,
        slotDurationMinutes: 60,
        bufferMinutes: 15,
        bookingHorizonDays: 14,
        minNoticeHours: 2,
        defaultWindows: [{ start: '09:00', end: '13:00' }],
        bookingMode: 'request',
      });
    }
  }, [existingBiz?.id, selectedBizId]);

  const isNonAppointmentCategory =
    category === 'food_culinary' || category === 'transport_local';

  // Build assembled live business object (for saving & live preview)
  const assembledBusiness: CommunityBusiness = useMemo(() => {
    const cleanNameHe = businessNameHe.trim() || businessNameEn.trim() || 'העסק שלי בגואה';
    const cleanNameEn = businessNameEn.trim() || businessNameHe.trim() || 'My Goa Business';
    const cleanOwnerHe = ownerNameHe.trim() || ownerNameEn.trim() || cleanNameHe;
    const cleanOwnerEn = ownerNameEn.trim() || ownerNameHe.trim() || cleanNameEn;
    const catMeta = CATEGORY_OPTIONS.find((c) => c.id === category) || CATEGORY_OPTIONS[0];
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    return {
      ...(existingBiz || {}),
      id: existingBiz?.id || draftId,
      category,
      businessNameHe: cleanNameHe,
      businessNameEn: cleanNameEn,
      specialtyHe: specialtyHe.trim() || catMeta.labelHe,
      specialtyEn: specialtyEn.trim() || catMeta.labelEn,
      ownerNameHe: cleanOwnerHe,
      ownerNameEn: cleanOwnerEn,
      ownerEmail: ownerEmail.trim().toLowerCase() || undefined,
      bioHe: bioHe.trim() || cleanNameHe,
      bioEn: bioEn.trim() || cleanNameEn,
      area,
      locationDetailsHe: locationDetailsHe.trim() || area,
      locationDetailsEn: locationDetailsEn.trim() || area,
      mapUrl: mapUrl.trim() || undefined,
      operatingHoursHe: operatingHoursHe.trim() || undefined,
      operatingHoursEn: operatingHoursEn.trim() || undefined,
      posterUrl: posterUrl.trim() || undefined,
      homeVisitAvailable,
      phone: phone.trim(),
      instagramHandle: instagramHandle.trim().replace(/^@/, '') || undefined,
      websiteUrl: websiteUrl.trim() || undefined,
      whatsappGroupUrl: whatsappGroupUrl.trim() || undefined,
      preferredContactLang,
      imageUrl: imageUrl.trim() || catMeta.defaultPhoto,
      availableDays: isNonAppointmentCategory ? [] : availableDays,
      timeSlots: isNonAppointmentCategory || !availability.enabled ? [] : timeSlots,
      bookedSlots: existingBiz?.bookedSlots || {},
      availability: isNonAppointmentCategory
        ? { ...availability, enabled: false }
        : availability,
      servicesMenu,
      tags: parsedTags,
      verifiedCommunityMember: existingBiz?.verifiedCommunityMember ?? true,
      onboardingStatus: existingBiz?.onboardingStatus || 'active_partner',
      onboardedAt: existingBiz?.onboardedAt || new Date().toISOString(),
      planTier: existingBiz?.planTier || 'free',
      setupFeePaid: existingBiz?.setupFeePaid || false,
      isFoundingPartner: existingBiz?.isFoundingPartner || false,
      landingPageRequested: existingBiz?.landingPageRequested ?? true,
      landingPageRequestedAt: existingBiz?.landingPageRequestedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [
    existingBiz,
    draftId,
    category,
    businessNameHe,
    businessNameEn,
    specialtyHe,
    specialtyEn,
    ownerNameHe,
    ownerNameEn,
    ownerEmail,
    bioHe,
    bioEn,
    area,
    locationDetailsHe,
    locationDetailsEn,
    mapUrl,
    operatingHoursHe,
    operatingHoursEn,
    posterUrl,
    homeVisitAvailable,
    phone,
    instagramHandle,
    websiteUrl,
    whatsappGroupUrl,
    preferredContactLang,
    imageUrl,
    isNonAppointmentCategory,
    availableDays,
    timeSlots,
    availability,
    servicesMenu,
    tagsInput,
  ]);

  const isLandingLive = hasDedicatedLandingPage(assembledBusiness);
  const publicLandingUrl = `https://www.wado.world/?tab=businesses&biz=${encodeURIComponent(
    assembledBusiness.id
  )}`;

  // Strictly scoped to this business only (never displays other businesses' events)
  const businessEvents = useMemo(
    () =>
      existingBiz
        ? entities.filter(
            (e) => e.businessId === existingBiz.id && e.moderationStatus !== 'archived'
          )
        : [],
    [entities, existingBiz]
  );

  const quotaStatus = useMemo(
    () => getBusinessQuotaStatus(assembledBusiness, entities),
    [assembledBusiness, entities]
  );

  // Quick Event Creator State (Step 4)
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitleHe, setEvTitleHe] = useState('');
  const [evTitleEn, setEvTitleEn] = useState('');
  const [evDescHe, setEvDescHe] = useState('');
  const [evDescEn, setEvDescEn] = useState('');
  const [evScheduleKind, setEvScheduleKind] = useState<'dated' | 'weekly'>('dated');
  const [evType, setEvType] = useState<EntityType>('event');
  const [evDate, setEvDate] = useState(() =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );
  const [evDayOfWeek, setEvDayOfWeek] = useState<number>(1);
  const [evStartTime, setEvStartTime] = useState('17:00');
  const [evEndTime, setEvEndTime] = useState('19:00');
  const [evPrice, setEvPrice] = useState<number>(500);
  const [evCurrency, setEvCurrency] = useState<'INR' | 'ILS' | 'USD' | 'FREE' | 'CONTACT'>('INR');
  const [evImageUrl, setEvImageUrl] = useState('');
  const [evUseCalendly, setEvUseCalendly] = useState(false);
  const [evAvailableDays, setEvAvailableDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [evTimeSlots, setEvTimeSlots] = useState<string[]>(['10:00', '11:30']);
  const [evAvailability, setEvAvailability] = useState<AvailabilityConfig>({
    enabled: false,
    slotDurationMinutes: 60,
    bufferMinutes: 15,
    bookingHorizonDays: 14,
    minNoticeHours: 2,
    defaultWindows: [{ start: '10:00', end: '14:00' }],
    bookingMode: 'request',
  });

  // Secure Image Upload Helper: Rate Limit + MIME/Extension/Magic Bytes + Size Ceiling
  const handleSecureImageUpload = async (
    file: File | undefined,
    onSuccess: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const rl = enforceRateLimit('file_upload');
    if (!rl.allowed) {
      setStepErrors([isHe ? rl.errorHe || 'מגבלת העלאת קבצים' : rl.errorEn || 'Upload rate limit exceeded']);
      return;
    }
    const validation = await validateSafeImageUpload(file);
    if (!validation.valid) {
      setStepErrors([
        isHe
          ? validation.errorHe || 'קובץ התמונה אינו תקין.'
          : validation.errorEn || 'Invalid image file.',
      ]);
      return;
    }
    try {
      let dataUrl = await compressImageFileToDataUrl(file, 840, 0.72);
      if (dataUrl.length > MAX_COMPRESSED_IMAGE_DATA_URL_LENGTH) {
        dataUrl = await compressImageFileToDataUrl(file, 640, 0.58);
      }
      if (dataUrl.length > MAX_COMPRESSED_IMAGE_DATA_URL_LENGTH) {
        setStepErrors([
          isHe
            ? 'התמונה כבדה מדי גם לאחר דחיסה (מקסימום 120KB). נסו תמונה קטנה יותר.'
            : 'Image is still too large after compression (max 120KB). Please choose a smaller photo.',
        ]);
        return;
      }
      setStepErrors([]);
      onSuccess(dataUrl);
    } catch {
      setStepErrors([
        isHe ? 'שגיאה בעיבוד התמונה. נסו קובץ JPG/PNG/WebP תקין.' : 'Failed to process image. Use a valid JPG/PNG/WebP file.',
      ]);
    }
  };

  // Per-step Wizard Validation before advancing to the next tab
  const validateStep = (step: StudioStep): string[] => {
    const errs: string[] = [];

    if (step === 'brand') {
      const hasName = businessNameHe.trim().length >= 2 || businessNameEn.trim().length >= 2;
      if (!hasName) {
        errs.push(
          isHe
            ? 'יש להזין שם עסק (לפחות 2 תווים בעברית או באנגלית).'
            : 'Business name is required (at least 2 characters in English or Hebrew).'
        );
      }
      const hasOwner = ownerNameHe.trim().length >= 2 || ownerNameEn.trim().length >= 2;
      if (!hasOwner) {
        errs.push(
          isHe
            ? 'יש להזין את שם בעל/ת העסק או המנחה (לפחות 2 תווים).'
            : 'Owner or practitioner name is required (at least 2 characters).'
        );
      }
      const hasBio = bioHe.trim().length >= 10 || bioEn.trim().length >= 10;
      if (!hasBio) {
        errs.push(
          isHe
            ? 'יש להזין תיאור קצר על העסק (לפחות 10 תווים בעברית או באנגלית).'
            : 'Please provide a short business bio/description (at least 10 characters).'
        );
      }
      if (ownerEmail.trim() && !isValidEmail(ownerEmail)) {
        errs.push(
          isHe
            ? 'כתובת ה-Gmail שהוזנה אינה תקינה.'
            : 'The entered owner Gmail address is not valid.'
        );
      }
      if (imageUrl.trim() && !sanitizeSafeUrl(imageUrl, { allowDataImage: true }).valid) {
        errs.push(
          isHe
            ? 'קישור תמונת הקאבר אינו תקין או אינו מאובטח (חובה https:// או תמונת JPG/PNG/WebP תקינה).'
            : 'Cover photo URL is invalid or unsafe (must be https:// or a valid uploaded JPG/PNG/WebP image).'
        );
      }
      if (posterUrl.trim() && !sanitizeSafeUrl(posterUrl, { allowDataImage: true }).valid) {
        errs.push(
          isHe
            ? 'קישור הפוסטר אינו תקין או אינו מאובטח (חובה https:// או תמונה שהועלתה).'
            : 'Poster image URL is invalid or unsafe (must be https:// or uploaded image).'
        );
      }
    }

    if (step === 'contact') {
      const phoneCheck = sanitizeAndValidatePhone(phone);
      if (!phoneCheck.valid || phoneCheck.cleaned.replace(/\D/g, '').length < 8) {
        errs.push(
          isHe
            ? 'יש להזין מספר וואטסאפ תקין כולל קידומת מדינה (8–15 ספרות, למשל 9198... או 9725...).'
            : 'A valid WhatsApp phone number with country code is required (8–15 digits, e.g. 9198... or 9725...).'
        );
      }
      const hasLocation =
        locationDetailsHe.trim().length >= 3 || locationDetailsEn.trim().length >= 3;
      if (!hasLocation) {
        errs.push(
          isHe
            ? 'יש להזין הכוונה למיקום העסק (לפחות 3 תווים).'
            : 'Please enter location details / landmark (at least 3 characters).'
        );
      }
      if (mapUrl.trim() && !sanitizeSafeUrl(mapUrl).valid) {
        errs.push(
          isHe
            ? 'קישור Google Maps חייב להתחיל ב-https://.'
            : 'Google Maps link must be a valid https:// URL.'
        );
      }
      if (websiteUrl.trim() && !sanitizeSafeUrl(websiteUrl).valid) {
        errs.push(
          isHe
            ? 'קישור האתר חייב להתחיל ב-https://.'
            : 'Website URL must be a valid https:// URL.'
        );
      }
      if (whatsappGroupUrl.trim() && !sanitizeSafeUrl(whatsappGroupUrl).valid) {
        errs.push(
          isHe
            ? 'קישור קבוצת הוואטסאפ חייב להתחיל ב-https://.'
            : 'WhatsApp group URL must be a valid https:// URL.'
        );
      }
      if (
        instagramHandle.trim() &&
        !/^@?[a-zA-Z0-9._]{2,40}$/.test(instagramHandle.trim())
      ) {
        errs.push(
          isHe
            ? 'שם משתמש אינסטגרם יכול להכיל רק אותיות באנגלית, ספרות, נקודה וקו תחתון.'
            : 'Instagram handle may only contain letters, numbers, dots, and underscores.'
        );
      }
    }

    if (step === 'services') {
      servicesMenu.forEach((srv, idx) => {
        if (!srv.nameHe.trim() && !srv.nameEn.trim()) {
          errs.push(
            isHe
              ? `שירות #${idx + 1} חסר שם (נא למלא בעברית או באנגלית, או להסיר אותו).`
              : `Service #${idx + 1} is missing a name (fill in EN/HE or remove it).`
          );
        }
        if (
          srv.priceCurrency !== 'FREE' &&
          srv.priceCurrency !== 'CONTACT' &&
          (isNaN(Number(srv.priceAmount)) || Number(srv.priceAmount) < 0 || Number(srv.priceAmount) > 500000)
        ) {
          errs.push(
            isHe
              ? `שירות #${idx + 1} כולל מחיר לא תקין.`
              : `Service #${idx + 1} has an invalid price.`
          );
        }
      });

      if (!isNonAppointmentCategory && availability.enabled) {
        if (availableDays.length === 0) {
          errs.push(
            isHe
              ? 'יומן Calendly מופעל — יש לבחור לפחות יום פעילות אחד.'
              : 'Calendly self-booking is enabled — please select at least one active day.'
          );
        }
        const wins = availability.defaultWindows || [];
        const hasInvalidWin = wins.some((w) => !w.start || !w.end || w.start >= w.end);
        if (wins.length === 0 || hasInvalidWin) {
          errs.push(
            isHe
              ? 'יש להגדיר טווח שעות תקין ביומן (שעת התחלה מוקדמת משעת הסיום).'
              : 'Please configure valid availability hours (start time before end time).'
          );
        }
      }
    }

    return errs;
  };

  const STEP_ORDER: StudioStep[] = ['brand', 'contact', 'services', 'events'];

  const handleGoToStep = (targetStep: StudioStep) => {
    const currentIdx = STEP_ORDER.indexOf(activeStep);
    const targetIdx = STEP_ORDER.indexOf(targetStep);

    // Moving backwards is always allowed
    if (targetIdx <= currentIdx) {
      setStepErrors([]);
      setActiveStep(targetStep);
      return;
    }

    // Validate every step up to targetIdx - 1 before advancing
    for (let i = 0; i < targetIdx; i++) {
      const stepToCheck = STEP_ORDER[i];
      const errs = validateStep(stepToCheck);
      if (errs.length > 0) {
        setActiveStep(stepToCheck);
        setStepErrors(errs);
        return;
      }
    }

    setStepErrors([]);
    setActiveStep(targetStep);
  };

  const handleSaveBusinessPage = (showAlert = true): boolean => {
    const requiredSteps: StudioStep[] = ['brand', 'contact', 'services'];
    for (const st of requiredSteps) {
      const errs = validateStep(st);
      if (errs.length > 0) {
        setActiveStep(st);
        setStepErrors(errs);
        return false;
      }
    }

    setStepErrors([]);
    const isBrandNew = !existingBiz;

    if (existingBiz) {
      onUpdateBusiness(assembledBusiness);
    } else {
      onSaveNewBusiness(assembledBusiness);
      setSelectedBizId(assembledBusiness.id);
      onNewLandingPageCreated?.(assembledBusiness);
    }

    const landingUrl = `https://www.wado.world/?tab=businesses&biz=${encodeURIComponent(
      assembledBusiness.id
    )}`;
    setSavedLandingUrl(landingUrl);

    if (showAlert) {
      setSaveToast(
        isHe
          ? isBrandNew
            ? 'העסק נשמר בהצלחה והתראה נשלחה ל-WADO Operations!'
            : 'פרטי דף הנחיתה נשמרו ועודכנו בהצלחה!'
          : isBrandNew
            ? 'Business page saved & WADO Operations has been notified!'
            : 'Business Landing Page saved successfully!'
      );
      setTimeout(() => setSaveToast(null), 6000);
    }
    return true;
  };

  // Service Menu Helpers
  const handleAddServiceOffer = () => {
    const newOffer: BusinessServiceOffer = {
      id: `srv-${Date.now()}`,
      nameHe: '',
      nameEn: '',
      descriptionHe: '',
      descriptionEn: '',
      durationMinutes: 60,
      priceAmount: 1000,
      priceCurrency: 'INR',
    };
    setServicesMenu((prev) => [...prev, newOffer]);
  };

  const handleUpdateServiceOffer = (
    id: string,
    patch: Partial<BusinessServiceOffer>
  ) => {
    setServicesMenu((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveServiceOffer = (id: string) => {
    setServicesMenu((prev) => prev.filter((item) => item.id !== id));
  };

  // Event Creator Helpers
  const resetEventForm = () => {
    setEditingEventId(null);
    setEvTitleHe('');
    setEvTitleEn('');
    setEvDescHe('');
    setEvDescEn('');
    setEvScheduleKind('dated');
    setEvType('event');
    setEvStartTime('17:00');
    setEvEndTime('19:00');
    setEvPrice(500);
    setEvCurrency('INR');
    setEvImageUrl('');
    setEvUseCalendly(false);
  };

  const loadEventIntoForm = (ev: LuzEntity) => {
    setEditingEventId(ev.id);
    setEvTitleHe(ev.titleHe);
    setEvTitleEn(ev.titleEn);
    setEvDescHe(ev.descriptionHe);
    setEvDescEn(ev.descriptionEn);
    setEvType(ev.type === 'rental' ? 'event' : ev.type);
    if (ev.date) {
      setEvScheduleKind('dated');
      setEvDate(ev.date);
    } else {
      setEvScheduleKind('weekly');
      setEvDayOfWeek(typeof ev.dayOfWeek === 'number' ? ev.dayOfWeek : 1);
    }
    setEvStartTime(ev.startTime || '17:00');
    setEvEndTime(ev.endTime || '19:00');
    setEvPrice(ev.priceAmount || 0);
    setEvCurrency(ev.priceCurrency || 'INR');
    setEvImageUrl(ev.imageUrl || '');
    const hasCal = Boolean(ev.availability?.enabled);
    setEvUseCalendly(hasCal);
    if (ev.availability) {
      setEvAvailability(ev.availability);
      setEvAvailableDays(ev.availableDays || [1, 2, 3, 4, 5]);
      setEvTimeSlots(ev.timeSlots || []);
    }
  };

  const handleSaveBusinessEvent = (e: React.FormEvent) => {
    e.preventDefault();
    // Ensure business itself is saved first so businessId links cleanly
    if (!existingBiz) {
      const ok = handleSaveBusinessPage(false);
      if (!ok) return;
    }

    if (!editingEventId && !isSuperAdmin && quotaStatus.isLimitReached) {
      return;
    }

    if (!evTitleHe.trim() && !evTitleEn.trim()) {
      alert(isHe ? 'נא להזין כותרת לאירוע / סדנה.' : 'Please enter an event or workshop title.');
      return;
    }

    const cleanTitleHe = evTitleHe.trim() || evTitleEn.trim();
    const cleanTitleEn = evTitleEn.trim() || evTitleHe.trim();
    const existingEv = editingEventId ? entities.find((x) => x.id === editingEventId) : null;

    const entityObj: LuzEntity = {
      ...(existingEv || {}),
      id: existingEv?.id || `ev-${assembledBusiness.id}-${Date.now()}`,
      businessId: assembledBusiness.id,
      type: evType,
      titleHe: cleanTitleHe,
      titleEn: cleanTitleEn,
      descriptionHe: evDescHe.trim() || cleanTitleHe,
      descriptionEn: evDescEn.trim() || cleanTitleEn,
      area: assembledBusiness.area,
      locationDetailsHe: assembledBusiness.locationDetailsHe,
      locationDetailsEn: assembledBusiness.locationDetailsEn,
      mapUrl: assembledBusiness.mapUrl,
      websiteUrl: assembledBusiness.websiteUrl,
      whatsappGroupUrl: assembledBusiness.whatsappGroupUrl,
      preferredContactLang: assembledBusiness.preferredContactLang,
      hostName: assembledBusiness.businessNameHe,
      hostNameEn: assembledBusiness.businessNameEn,
      hostPhone: assembledBusiness.phone,
      priceAmount: evCurrency === 'FREE' || evCurrency === 'CONTACT' ? 0 : Number(evPrice) || 0,
      priceCurrency: evCurrency,
      audience: existingEv?.audience || 'all',
      ingestionSource: 'web',
      moderationStatus: 'approved',
      imageUrl: evImageUrl.trim() || assembledBusiness.imageUrl,
      tags: assembledBusiness.tags,
      rsvpCount: existingEv?.rsvpCount || 0,
      date: evScheduleKind === 'dated' ? evDate : undefined,
      dayOfWeek: evScheduleKind === 'weekly' ? evDayOfWeek : undefined,
      startTime: evStartTime,
      endTime: evEndTime,
      availableDays: evUseCalendly && !isNonAppointmentCategory ? evAvailableDays : undefined,
      timeSlots: evUseCalendly && !isNonAppointmentCategory ? evTimeSlots : undefined,
      availability:
        evUseCalendly && !isNonAppointmentCategory
          ? { ...evAvailability, enabled: true }
          : { ...evAvailability, enabled: false },
      updatedAt: new Date().toISOString(),
      createdAt: existingEv?.createdAt || new Date().toISOString(),
    };

    if (existingEv) {
      onUpdateEntity(entityObj);
    } else {
      onAddEntity(entityObj);
    }

    resetEventForm();
    setSaveToast(
      isHe
        ? existingEv
          ? 'האירוע עודכן בהצלחה!'
          : 'האירוע נוסף ופורסם בלוח האירועים ובדף העסק!'
        : existingEv
          ? 'Event updated!'
          : 'Event published to Schedule & Business Page!'
    );
    setTimeout(() => setSaveToast(null), 4000);
  };

  const steps: Array<{ id: StudioStep; num: number; labelHe: string; labelEn: string }> = [
    { id: 'brand', num: 1, labelHe: 'פרטי העסק ותמונות', labelEn: 'Brand & Story' },
    { id: 'contact', num: 2, labelHe: 'מיקום וקישורים', labelEn: 'Location & Contact' },
    { id: 'services', num: 3, labelHe: 'שירותים ויומן תורים', labelEn: 'Services & Calendly' },
    { id: 'events', num: 4, labelHe: 'אירועים וזמינויות', labelEn: 'Events & Quota' },
  ];

  const NextArrow = isHe ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12" dir={isHe ? 'rtl' : 'ltr'}>
      {/* Top Studio Header & Billing Gate Card */}
      <section className="hallmark-plate p-5 sm:p-7 space-y-5 border-2 border-accent/20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-bold">
              <Store className="w-3.5 h-3.5" />
              <span>
                {isHe
                  ? 'WADO Business Studio · הקמת דף נחיתה ואירועים'
                  : 'WADO Business Studio · Landing Page & Events Builder'}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">
              {existingBiz
                ? isHe
                  ? `ניהול דף הנחיתה — ${existingBiz.businessNameHe}`
                  : `Manage Business Page — ${existingBiz.businessNameEn}`
                : isHe
                  ? 'הקימו דף נחיתה עסקי משלכם ב-WADO'
                  : 'Create Your WADO Business Landing Page'}
            </h1>
            <p className="text-xs sm:text-sm text-ink-2 max-w-2xl">
              {isHe
                ? 'הזינו את סיפור העסק, תפריט השירותים, יומן תיאום עצמאי (0% עמלה) ועד 5 אירועים חינם בחודש במסלול Freemium.'
                : 'Add your bilingual story, services menu, 0%-commission Calendly availability, and up to 5 free monthly events on Starter Freemium.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onBackToBusinesses && (
              <button
                type="button"
                onClick={onBackToBusinesses}
                className="px-3.5 py-2 rounded-xl border border-rule bg-paper text-xs font-semibold text-ink-2 hover:text-ink"
              >
                {isHe ? 'חזרה לעסקים' : 'Back to Directory'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLivePreview(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rule-strong bg-paper hover:bg-paper-2 text-xs sm:text-sm font-bold text-ink transition-colors"
            >
              <Eye className="w-4 h-4 text-accent" />
              <span>{isHe ? 'תצוגה מקדימה חיה' : 'Live Page Preview'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSaveBusinessPage(true)}
              className="hallmark-btn-primary !px-5 !py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isHe ? 'שמירת דף העסק' : 'Save Business Page'}</span>
            </button>
          </div>
        </div>

        {/* Super Admin Selector */}
        {isSuperAdmin && (
          <div className="pt-3 border-t border-rule flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-ink">
              {isHe ? 'מצב אדמין — בחירת עסק לעריכה:' : 'Admin — Select Business:'}
            </span>
            <select
              value={selectedBizId}
              onChange={(e) => setSelectedBizId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-paper border border-rule font-semibold text-ink"
            >
              <option value="__new__">
                {isHe ? '➕ הקמת עסק חדש מאפס' : '➕ Create Brand-New Business'}
              </option>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {isHe ? b.businessNameHe : b.businessNameEn}{' '}
                  {hasDedicatedLandingPage(b) ? '✓ (Landing Live)' : '(Basic / Draft)'}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Billing Status & Public Activation Banner */}
        {isLandingLive ? (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
              <div className="text-xs sm:text-sm">
                <span className="font-bold text-ink">
                  {isHe ? 'דף הנחיתה שלך פעיל ופתוח לציבור!' : 'Your Dedicated Landing Page is Live!'}
                </span>{' '}
                <span className="text-ink-2 break-all">{publicLandingUrl}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(publicLandingUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2500);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-500/30 text-xs font-bold text-emerald-800 hover:bg-emerald-50 shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>
                {copiedLink
                  ? isHe
                    ? 'הקישור הועתק!'
                    : 'Link Copied!'
                  : isHe
                    ? 'העתקת קישור לדף'
                    : 'Copy Page Link'}
              </span>
            </button>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm">
                <div className="font-bold text-ink">
                  {isHe
                    ? `הקמת דף נחיתה מלא ב-wado.world — ₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()} חד-פעמי (0% עמלה)`
                    : `Unlock Dedicated Public Landing Page — ₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()} One-Time (0% Commission)`}
                </div>
                <p className="text-ink-2 leading-relaxed">
                  {isHe
                    ? 'כל הפרטים שתמלאו כאן נשמרים כטיוטה חיה (ותוכלו לצפות בהם ב"תצוגה מקדימה חיה"), ואירועי ה-Freemium שלכם (עד 5 בחודש) מתפרסמים חינם! להפעלת דף הנחיתה הציבורי המלא שלחו לאישור בוואטסאפ.'
                    : 'Everything you build here is saved as your live draft (check "Live Page Preview" anytime), and up to 5 monthly events publish free! To unlock your public Landing Page URL, request one-time ₹1,000 activation via WhatsApp.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="px-3.5 py-2 rounded-xl bg-white/80 border border-amber-600/30 text-xs font-semibold text-ink hover:bg-white"
                >
                  {isHe ? 'פירוט חבילות' : 'View Pricing'}
                </button>
              )}
              <a
                href={buildBillingWhatsAppUrl({
                  lang,
                  intent: 'setup_page',
                  businessName: assembledBusiness.businessNameEn || assembledBusiness.businessNameHe,
                  businessId: assembledBusiness.id,
                  ownerEmail: assembledBusiness.ownerEmail,
                })}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  handleSaveBusinessPage(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-canopy-950 text-white text-xs font-bold hover:bg-canopy-900 shadow-sm"
              >
                <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {isHe
                    ? `הפעלת דף נחיתה בוואטסאפ (₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()})`
                    : `Activate Page on WhatsApp (₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()})`}
                </span>
              </a>
            </div>
          </div>
        )}

        {saveToast && (
          <div className="p-3 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveToast}</span>
          </div>
        )}

        {/* Prominent New Landing Page Link Card shown immediately after saving */}
        {savedLandingUrl && (
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {isHe
                      ? 'הקישור לדף הנחיתה של העסק שלך מוכן!'
                      : 'Your Business Landing Page Link is Ready!'}
                  </span>
                </div>
                <a
                  href={savedLandingUrl}
                  target="_blank"
                  rel="noreferrer"
                  dir="ltr"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold text-accent hover:underline break-all"
                >
                  <span>{savedLandingUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                {!isLandingLive && (
                  <p className="text-[11px] text-ink-2">
                    {isHe
                      ? 'כבעל/ת העסק המחובר/ת תוכלו לפתוח ולצפות בקישור מיידית. חשיפה לציבור הרחב תיפתח ברגע שאדמין WADO יאשר את הפעלת הדף (₹1,000 חד-פעמי).'
                      : 'As the signed-in owner you can open this link right away. Public access unlocks as soon as WADO Admin activates your ₹1,000 setup.'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={savedLandingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hallmark-btn-primary !px-3.5 !py-2 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isHe ? 'פתיחת דף הנחיתה' : 'Open Landing Page'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(savedLandingUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2500);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-500/40 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {copiedLink
                      ? isHe
                        ? 'הועתק!'
                        : 'Copied!'
                      : isHe
                        ? 'העתקת קישור'
                        : 'Copy Link'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Inline Wizard Validation Errors */}
        {stepErrors.length > 0 && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-700 space-y-1.5">
            <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {isHe
                  ? 'יש להשלים או לתקן את הפרטים הבאים לפני המעבר לשלב הבא:'
                  : 'Please fix the following before continuing:'}
              </span>
            </div>
            <ul className="list-disc list-inside text-xs space-y-0.5">
              {stepErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 4-Step Wizard Navigation */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2">
          {steps.map((st) => {
            const active = activeStep === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handleGoToStep(st.id)}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-start transition-all ${
                  active
                    ? 'bg-ink text-paper border-ink shadow-sm'
                    : 'bg-paper text-ink-2 border-rule hover:bg-paper-2'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                    active ? 'bg-accent text-white' : 'bg-paper-2 text-ink'
                  }`}
                >
                  {st.num}
                </span>
                <span className="text-xs sm:text-sm font-bold truncate">
                  {isHe ? st.labelHe : st.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* =================================================================
          STEP 1: BRAND, STORY & PHOTOS
         ================================================================= */}
      {activeStep === 'brand' && (
        <section className="hallmark-plate p-6 sm:p-8 space-y-6">
          <div className="border-b border-rule pb-4">
            <h2 className="font-display text-xl font-bold text-ink">
              {isHe ? '1. פרטי העסק, סיפור ותמונות' : '1. Business Identity, Story & Photos'}
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-1">
              {isHe
                ? 'מומלץ למלא בעברית ובאנגלית כדי להופיע בצורה מושלמת גם לקהילה הישראלית וגם לקהל הבינלאומי בגואה (אך מספיקה גם שפה אחת).'
                : 'Fill in English and/or Hebrew so both international travelers and local community members can discover you.'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'קטגוריית העסק *' : 'Business Category *'}
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as BusinessCategory;
                  setCategory(nextCat);
                  const found = CATEGORY_OPTIONS.find((c) => c.id === nextCat);
                  if (found && CATEGORY_OPTIONS.some((c) => c.defaultPhoto === imageUrl)) {
                    setImageUrl(found.defaultPhoto);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm font-semibold text-ink"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isHe ? cat.labelHe : cat.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'שם העסק (עברית) *' : 'Business Name (Hebrew)'}
              </label>
              <input
                type="text"
                value={businessNameHe}
                onChange={(e) => setBusinessNameHe(e.target.value)}
                placeholder={isHe ? 'למשל: סטודיו נשימה ויוגה פטנם' : 'Hebrew name (optional)'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'שם העסק (English) *' : 'Business Name (English) *'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={businessNameEn}
                onChange={(e) => setBusinessNameEn(e.target.value)}
                placeholder="e.g. Prana Breath & Yoga Studio"
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'התמחות / שורת כותרת קצרה (עברית)' : 'Short Tagline / Specialty (Hebrew)'}
              </label>
              <input
                type="text"
                value={specialtyHe}
                onChange={(e) => setSpecialtyHe(e.target.value)}
                placeholder={isHe ? 'למשל: שיעורי האטה יוגה, אמבטיות קרח וסדנאות נשימה' : 'Short Hebrew tagline'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'התמחות / שורת כותרת קצרה (English)' : 'Short Tagline / Specialty (English)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={specialtyEn}
                onChange={(e) => setSpecialtyEn(e.target.value)}
                placeholder="e.g. Daily Hatha Yoga, Ice Baths & Breathwork"
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'שם בעל/ת העסק או המנחה (עברית)' : 'Owner / Practitioner Name (Hebrew)'}
              </label>
              <input
                type="text"
                value={ownerNameHe}
                onChange={(e) => setOwnerNameHe(e.target.value)}
                placeholder={isHe ? 'למשל: דנה לוי' : 'Owner name (HE)'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'שם בעל/ת העסק (English)' : 'Owner / Practitioner Name (English)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={ownerNameEn}
                onChange={(e) => setOwnerNameEn(e.target.value)}
                placeholder="e.g. Dana Levy"
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-bold text-ink">
                {isHe
                  ? 'אימייל Google לניהול עצמי של העסק (מאפשר כניסה מהירה ב-Google Sign-In)'
                  : 'Owner Gmail Address (enables 1-click Google Sign-In in Host Portal)'}
              </label>
              <input
                type="email"
                dir="ltr"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="yourbusiness@gmail.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'אודות העסק והסיפור שלכם (עברית)' : 'About & Story (Hebrew)'}
              </label>
              <textarea
                rows={4}
                value={bioHe}
                onChange={(e) => setBioHe(e.target.value)}
                placeholder={
                  isHe
                    ? 'ספרו על הניסיון שלכם, למי השירות מתאים, ומה הופך את המקום שלכם למיוחד בגואה...'
                    : 'Full description in Hebrew...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'אודות העסק והסיפור שלכם (English)' : 'About & Story (English)'}
              </label>
              <textarea
                rows={4}
                dir="ltr"
                value={bioEn}
                onChange={(e) => setBioEn(e.target.value)}
                placeholder="Share your background, what guests can expect, and why visitors love your space..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>
          </div>

          {/* Cover Photo & Poster Uploader */}
          <div className="pt-4 border-t border-rule grid md:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'תמונת קאבר ראשית של העסק' : 'Main Cover Photo'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-paper-2 hover:bg-paper-3 border border-rule text-xs font-bold text-ink cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-accent" />
                  <span>{isHe ? 'העלאת תמונה מהמכשיר' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      void handleSecureImageUpload(e.target.files?.[0], (dataUrl) => {
                        setImageUrl(dataUrl);
                      });
                      e.target.value = '';
                    }}
                  />
                </label>
                <span className="text-[11px] text-muted">
                  {isHe ? 'או הדביקו קישור לתמונה:' : 'or paste image URL:'}
                </span>
              </div>
              <input
                type="text"
                dir="ltr"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl bg-paper border border-rule text-xs text-ink"
              />
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="Cover preview"
                  className="w-full h-40 object-cover rounded-2xl border border-rule"
                />
              )}
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-ink">
                {isHe
                  ? 'פוסטר / תפריט / לוח שעות בתמונה (אופציונלי)'
                  : 'Optional Menu / Weekly Schedule Poster'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-paper-2 hover:bg-paper-3 border border-rule text-xs font-bold text-ink cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5 text-accent" />
                  <span>{isHe ? 'העלאת פוסטר / תפריט' : 'Upload Poster'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      void handleSecureImageUpload(e.target.files?.[0], (dataUrl) => {
                        setPosterUrl(dataUrl);
                      });
                      e.target.value = '';
                    }}
                  />
                </label>
                {posterUrl && (
                  <button
                    type="button"
                    onClick={() => setPosterUrl('')}
                    className="text-xs text-red-600 font-semibold hover:underline"
                  >
                    {isHe ? 'הסרה' : 'Remove'}
                  </button>
                )}
              </div>
              <input
                type="text"
                dir="ltr"
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                placeholder="https://... (optional poster or menu image)"
                className="w-full px-3 py-2 rounded-xl bg-paper border border-rule text-xs text-ink"
              />
              {posterUrl && (
                <img
                  src={posterUrl}
                  alt="Poster preview"
                  className="w-full h-40 object-cover rounded-2xl border border-rule"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => handleGoToStep('contact')}
              className="hallmark-btn-primary text-sm inline-flex items-center gap-2"
            >
              <span>{isHe ? 'המשך למיקום וקישורים' : 'Next: Location & Contact'}</span>
              <NextArrow className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* =================================================================
          STEP 2: LOCATION, WHATSAPP & SOCIAL LINKS
         ================================================================= */}
      {activeStep === 'contact' && (
        <section className="hallmark-plate p-6 sm:p-8 space-y-6">
          <div className="border-b border-rule pb-4">
            <h2 className="font-display text-xl font-bold text-ink">
              {isHe ? '2. מיקום, וואטסאפ, שעות פעילות וקישורים' : '2. Location, WhatsApp & Social Links'}
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-1">
              {isHe
                ? 'מספר הוואטסאפ שלכם יקבל פניות והזמנות ישירות מהלקוחות עם קוד ייחוס #WADO-XXXX (ללא עמלות תיווך).'
                : 'Your WhatsApp number receives direct bookings & inquiries tagged #WADO-XXXX at 0% commission.'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'מספר וואטסאפ לקבלת הזמנות ופניות (עם קידומת מדינה) *' : 'WhatsApp Phone (with country code) *'}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="919876543210 / 972501234567"
                  className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm font-mono text-ink"
                />
              </div>
              <p className="text-[11px] text-muted">
                {isHe
                  ? '4 הספרות האחרונות של המספר ישמשו גם כקוד הגישה המהיר שלכם לפורטל הספקים.'
                  : 'The last 4 digits also act as your quick Host Portal passcode.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'שפת פנייה מועדפת בוואטסאפ' : 'Preferred WhatsApp Message Language'}
              </label>
              <select
                value={preferredContactLang}
                onChange={(e) => setPreferredContactLang(e.target.value as Language)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm font-semibold text-ink"
              >
                <option value="en">{isHe ? 'English (מומלץ לעסקים בינלאומיים/מקומיים)' : 'English'}</option>
                <option value="he">{isHe ? 'עברית' : 'Hebrew (עברית)'}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'חוף / אזור בגואה *' : 'Beach / Area in South Goa *'}
              </label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value as GoaArea)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm font-semibold text-ink"
              >
                {GOA_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'קישור ל-Google Maps (אופציונלי)' : 'Google Maps Link (Optional)'}
              </label>
              <input
                type="url"
                dir="ltr"
                value={mapUrl}
                onChange={(e) => setMapUrl(e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'הכוונה מדויקת למיקום (עברית)' : 'Exact Location Details (Hebrew)'}
              </label>
              <input
                type="text"
                value={locationDetailsHe}
                onChange={(e) => setLocationDetailsHe(e.target.value)}
                placeholder={isHe ? 'למשל: כביש החוף פטנם, 2 דקות הליכה מ-Chai Shop' : 'Location details (HE)'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'הכוונה מדויקת למיקום (English)' : 'Exact Location Details (English)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={locationDetailsEn}
                onChange={(e) => setLocationDetailsEn(e.target.value)}
                placeholder="e.g. Patnem Beach Road, 2 min walk from Chai Shop"
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'שעות פעילות (עברית)' : 'Operating Hours (Hebrew)'}
              </label>
              <input
                type="text"
                value={operatingHoursHe}
                onChange={(e) => setOperatingHoursHe(e.target.value)}
                placeholder={isHe ? 'למשל: א׳–ש׳ · 08:30–19:30' : 'Operating hours (HE)'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'שעות פעילות (English)' : 'Operating Hours (English)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={operatingHoursEn}
                onChange={(e) => setOperatingHoursEn(e.target.value)}
                placeholder="e.g. Mon–Sat · 08:30 – 19:30"
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'אינסטגרם (ללא @)' : 'Instagram Handle'}
              </label>
              <div className="relative">
                <Instagram className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  type="text"
                  dir="ltr"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="your.goa.studio"
                  className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'אתר חיצוני / קישור לתפריט (אופציונלי)' : 'Website / Online Menu URL (Optional)'}
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  type="url"
                  dir="ltr"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'קישור לקבוצת וואטסאפ של העסק (אופציונלי)' : 'WhatsApp Community Group URL (Optional)'}
              </label>
              <input
                type="url"
                dir="ltr"
                value={whatsappGroupUrl}
                onChange={(e) => setWhatsappGroupUrl(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                {isHe ? 'תגיות חיפוש (מופרדות בפסיק)' : 'Search Tags (comma-separated)'}
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder={isHe ? 'יוגה, נשימה, אמבטיית קרח, פטנם' : 'Yoga, Breathwork, Ice Bath, Patnem'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm text-ink"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={homeVisitAvailable}
              onChange={(e) => setHomeVisitAvailable(e.target.checked)}
              className="w-4 h-4 rounded text-accent"
            />
            <span className="text-sm font-semibold text-ink">
              {isHe
                ? 'מגיע/ה גם עד הבית / הווילה של הלקוח (Home Visits / Delivery)'
                : 'Available for Home / Villa Visits or Delivery'}
            </span>
          </label>

          <div className="flex justify-between pt-4 border-t border-rule">
            <button
              type="button"
              onClick={() => setActiveStep('brand')}
              className="px-4 py-2 rounded-xl border border-rule text-sm font-semibold text-ink-2 hover:text-ink"
            >
              {isHe ? 'חזרה לשלב 1' : 'Back'}
            </button>
            <button
              type="button"
              onClick={() => handleGoToStep('services')}
              className="hallmark-btn-primary text-sm inline-flex items-center gap-2"
            >
              <span>{isHe ? 'המשך לשירותים ויומן תורים' : 'Next: Services & Availability'}</span>
              <NextArrow className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* =================================================================
          STEP 3: SERVICES MENU & CALENDLY SELF-BOOKING AVAILABILITY
         ================================================================= */}
      {activeStep === 'services' && (
        <section className="hallmark-plate p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rule pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-ink">
                {isHe ? '3. תפריט שירותים ויומן תיאום תורים (Calendly)' : '3. Services Menu & Self-Booking Calendar'}
              </h2>
              <p className="text-xs sm:text-sm text-muted mt-1">
                {isHe
                  ? 'הציגו מחירון מסודר בדף הנחיתה והגדירו שעות פנויות לתיאום עצמאי של לקוחות ב-0% עמלה.'
                  : 'List your offerings & pricing clearly on your Landing Page and optionally let clients book open time slots.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddServiceOffer}
              className="hallmark-btn-primary !px-4 !py-2 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{isHe ? 'הוספת שירות / פריט לתפריט' : 'Add Service / Menu Item'}</span>
            </button>
          </div>

          {/* Services Menu List */}
          {servicesMenu.length === 0 ? (
            <div className="p-6 rounded-2xl bg-paper-2 border border-dashed border-rule text-center space-y-2">
              <p className="text-sm font-semibold text-ink">
                {isHe ? 'עדיין לא הוספתם שירותים למחירון הדף' : 'No services added to your menu yet'}
              </p>
              <p className="text-xs text-muted">
                {isHe
                  ? 'לחצו על "הוספת שירות" למעלה כדי להוסיף טיפולים, שיעורים פרטיים, כרטיסיות או מנות מומלצות.'
                  : 'Click "Add Service / Menu Item" above to showcase sessions, private classes, packages, or signature dishes.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {servicesMenu.map((srv, idx) => (
                <div
                  key={srv.id}
                  className="p-4 rounded-2xl bg-paper border border-rule space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-accent">
                      {isHe ? `שירות #${idx + 1}` : `Service #${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveServiceOffer(srv.id)}
                      className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isHe ? 'הסרה' : 'Remove'}</span>
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={srv.nameHe}
                      onChange={(e) =>
                        handleUpdateServiceOffer(srv.id, { nameHe: e.target.value })
                      }
                      placeholder={isHe ? 'שם השירות (עברית)' : 'Service Name (HE)'}
                      className="px-3 py-2 rounded-xl bg-white border border-rule text-xs sm:text-sm text-ink"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={srv.nameEn}
                      onChange={(e) =>
                        handleUpdateServiceOffer(srv.id, { nameEn: e.target.value })
                      }
                      placeholder="Service Name (EN)"
                      className="px-3 py-2 rounded-xl bg-white border border-rule text-xs sm:text-sm text-ink"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        value={srv.priceAmount}
                        disabled={srv.priceCurrency === 'FREE' || srv.priceCurrency === 'CONTACT'}
                        onChange={(e) =>
                          handleUpdateServiceOffer(srv.id, {
                            priceAmount: Number(e.target.value) || 0,
                          })
                        }
                        placeholder="1000"
                        className="w-24 px-3 py-2 rounded-xl bg-white border border-rule text-xs sm:text-sm text-ink disabled:opacity-50"
                      />
                      <select
                        value={srv.priceCurrency}
                        onChange={(e) =>
                          handleUpdateServiceOffer(srv.id, {
                            priceCurrency: e.target.value as BusinessServiceOffer['priceCurrency'],
                          })
                        }
                        className="flex-1 px-2.5 py-2 rounded-xl bg-white border border-rule text-xs font-bold text-ink"
                      >
                        <option value="INR">₹ INR</option>
                        <option value="ILS">₪ ILS</option>
                        <option value="USD">$ USD</option>
                        <option value="FREE">{isHe ? 'חינם' : 'Free'}</option>
                        <option value="CONTACT">{isHe ? 'לתיאום' : 'Contact'}</option>
                      </select>
                    </div>
                    {!isNonAppointmentCategory && (
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-muted shrink-0" />
                        <input
                          type="number"
                          min={10}
                          step={5}
                          value={srv.durationMinutes || 60}
                          onChange={(e) =>
                            handleUpdateServiceOffer(srv.id, {
                              durationMinutes: Number(e.target.value) || 60,
                            })
                          }
                          className="w-20 px-2.5 py-2 rounded-xl bg-white border border-rule text-xs sm:text-sm text-ink"
                        />
                        <span className="text-xs text-muted">{isHe ? 'דק׳' : 'min'}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Self-Booking Availability Configurator (Non-Food / Non-Transport Only) */}
          <div className="pt-4 border-t border-rule">
            {isNonAppointmentCategory ? (
              <div className="p-4 rounded-2xl bg-paper-2 border border-rule text-xs sm:text-sm text-ink-2">
                {isHe
                  ? '💡 עבור מסעדות, אוכל ביתי ושירותי הסעות אין צורך ביומן תורים (Calendly) — הלקוחות פונים ומזמינים ישירות בוואטסאפ לפי שעות הפעילות והמחירון שהגדרתם.'
                  : '💡 For restaurants, food kitchens, and local transport, Calendly slot pickers are automatically disabled — guests message or order directly via WhatsApp during your operating hours.'}
              </div>
            ) : (
              <AvailabilityConfigurator
                lang={lang}
                availableDays={availableDays}
                availability={availability}
                onChange={(nextDays, nextCfg, nextLegacySlots) => {
                  setAvailableDays(nextDays);
                  setAvailability(nextCfg);
                  setTimeSlots(nextLegacySlots);
                }}
              />
            )}
          </div>

          <div className="flex justify-between pt-4 border-t border-rule">
            <button
              type="button"
              onClick={() => setActiveStep('contact')}
              className="px-4 py-2 rounded-xl border border-rule text-sm font-semibold text-ink-2 hover:text-ink"
            >
              {isHe ? 'חזרה לשלב 2' : 'Back'}
            </button>
            <button
              type="button"
              onClick={() => {
                const ok = handleSaveBusinessPage(false);
                if (ok) {
                  setActiveStep('events');
                }
              }}
              className="hallmark-btn-primary text-sm inline-flex items-center gap-2"
            >
              <span>{isHe ? 'שמירה והמשך לאירועים וזמינויות' : 'Save & Next: Events'}</span>
              <NextArrow className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* =================================================================
          STEP 4: EVENTS & WORKSHOPS WITH AVAILABILITIES (UNDER BILLING QUOTA)
         ================================================================= */}
      {activeStep === 'events' && (
        <section className="hallmark-plate p-6 sm:p-8 space-y-6">
          {/* Monthly Billing Quota Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-paper-2 border border-rule flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent" />
                <span className="text-xs sm:text-sm font-bold text-ink">
                  {isHe
                    ? `מכסת אירועים חודשית (${quotaStatus.plan.labelHe}): `
                    : `Monthly Events Quota (${quotaStatus.plan.labelEn}): `}
                  <span className={quotaStatus.isLimitReached ? 'text-red-600' : 'text-accent'}>
                    {quotaStatus.limit === Infinity
                      ? isHe
                        ? `${quotaStatus.used} אירועים פעילים · ללא הגבלה`
                        : `${quotaStatus.used} active · Unlimited`
                      : `${quotaStatus.used} / ${quotaStatus.limit}`}
                  </span>
                </span>
              </div>
              <p className="text-xs text-muted">
                {isHe
                  ? 'כל אירוע או סדנה שתוסיפו כאן יופיעו אוטומטית גם בלוח האירועים הראשי של WADO וגם בדף הנחיתה של העסק שלכם.'
                  : 'Every event or workshop added here appears automatically on the main WADO Schedule and inside your Business Landing Page.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenFullEventsManager && existingBiz && (
                <button
                  type="button"
                  onClick={onOpenFullEventsManager}
                  className="px-3.5 py-2 rounded-xl bg-white border border-rule text-xs font-semibold text-ink hover:bg-paper inline-flex items-center gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5 text-accent" />
                  <span>{isHe ? 'מנהל האירועים המתקדם' : 'Full Events Manager'}</span>
                </button>
              )}
              {quotaStatus.tier === 'free' && (
                <a
                  href={buildBillingWhatsAppUrl({
                    lang,
                    intent: 'upgrade_pro',
                    businessName: assembledBusiness.businessNameEn,
                    businessId: assembledBusiness.id,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-canopy-950 text-white text-xs font-bold hover:bg-canopy-900 inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isHe ? 'שדרוג ל-Partner Pro (20 בחודש)' : 'Upgrade to Pro (20/mo)'}</span>
                </a>
              )}
            </div>
          </div>

          {/* Existing Business Events */}
          {businessEvents.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-ink">
                {isHe
                  ? `האירועים והסדנאות של העסק (${businessEvents.length})`
                  : `Your Published Events & Workshops (${businessEvents.length})`}
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {businessEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-2xl bg-paper border border-rule flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-ink truncate">
                        {isHe ? ev.titleHe : ev.titleEn}
                      </div>
                      <div className="text-xs text-muted flex items-center gap-2 mt-0.5">
                        <Calendar className="w-3 h-3 text-accent shrink-0" />
                        <span>
                          {ev.date
                            ? ev.date
                            : typeof ev.dayOfWeek === 'number'
                              ? isHe
                                ? `כל ${DAY_NAMES_HE[ev.dayOfWeek]}`
                                : `Every ${DAY_NAMES_EN[ev.dayOfWeek]}`
                              : ''}{' '}
                          {ev.startTime ? `· ${ev.startTime}` : ''}
                        </span>
                        {ev.availability?.enabled && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-bold">
                            Calendly
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadEventIntoForm(ev)}
                        className="p-2 rounded-lg border border-rule bg-white text-ink hover:text-accent"
                        title={isHe ? 'עריכה' : 'Edit'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              isHe ? 'למחוק אירוע זה?' : 'Delete this event?'
                            )
                          ) {
                            onDeleteEntity(ev.id);
                          }
                        }}
                        className="p-2 rounded-lg border border-rule bg-white text-red-600 hover:bg-red-50"
                        title={isHe ? 'מחיקה' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Billing Limit Reached Lock vs Add/Edit Event Form */}
          {!editingEventId && !isSuperAdmin && quotaStatus.isLimitReached ? (
            <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-4">
              <Lock className="w-8 h-8 text-amber-700 mx-auto" />
              <div className="space-y-1 max-w-lg mx-auto">
                <h3 className="font-display text-lg font-bold text-ink">
                  {isHe
                    ? `ניצלתם את כל מכסת האירועים החודשית במסלול ${quotaStatus.plan.labelHe} (${quotaStatus.used}/${quotaStatus.limit})`
                    : `You've reached your ${quotaStatus.plan.labelEn} monthly limit (${quotaStatus.used}/${quotaStatus.limit} events)`}
                </h3>
                <p className="text-xs sm:text-sm text-ink-2">
                  {isHe
                    ? 'שדרגו ל-Partner Pro (₹999 לחודש — עד 20 אירועים וסדנאות קבועות) או ל-Flagship Venue (₹2,499 לחודש — ללא הגבלה) כדי להמשיך להעלות אירועים החודש.'
                    : 'Upgrade to Partner Pro (₹999/mo · up to 20 events) or Flagship Venue (₹2,499/mo · unlimited) to publish more events this month.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href={buildBillingWhatsAppUrl({
                    lang,
                    intent: 'upgrade_pro',
                    businessName: assembledBusiness.businessNameEn,
                    businessId: assembledBusiness.id,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="hallmark-btn-primary text-xs font-bold inline-flex items-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{isHe ? 'שדרוג ל-Partner Pro בוואטסאפ' : 'Upgrade to Partner Pro'}</span>
                </a>
                <a
                  href={buildBillingWhatsAppUrl({
                    lang,
                    intent: 'upgrade_venue',
                    businessName: assembledBusiness.businessNameEn,
                    businessId: assembledBusiness.id,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-full border border-rule-strong bg-white text-xs font-bold text-ink hover:bg-paper-2"
                >
                  {isHe ? 'מסלול Venue ללא הגבלה' : 'Unlimited Venue Plan'}
                </a>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSaveBusinessEvent}
              className="p-5 rounded-2xl bg-paper border border-rule space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-ink">
                  {editingEventId
                    ? isHe
                      ? 'עריכת אירוע / סדנה'
                      : 'Edit Event / Workshop'
                    : isHe
                      ? 'הוספת אירוע, סדנה או שיעור חדש לעסק'
                      : 'Add New Event, Workshop, or Class'}
                </h3>
                {editingEventId && (
                  <button
                    type="button"
                    onClick={resetEventForm}
                    className="text-xs font-semibold text-muted hover:text-ink"
                  >
                    {isHe ? 'ביטול עריכה' : 'Cancel Edit'}
                  </button>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'שם האירוע / הסדנה (עברית) *' : 'Event / Workshop Title (Hebrew)'}
                  </label>
                  <input
                    type="text"
                    value={evTitleHe}
                    onChange={(e) => setEvTitleHe(e.target.value)}
                    placeholder={isHe ? 'למשל: סדנת נשימה ואמבטיית קרח בשקיעה' : 'Title (HE)'}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm text-ink"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'שם האירוע / הסדנה (English) *' : 'Event / Workshop Title (English) *'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={evTitleEn}
                    onChange={(e) => setEvTitleEn(e.target.value)}
                    placeholder="e.g. Sunset Breathwork & Ice Bath Journey"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm text-ink"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'סוג הפעילות' : 'Activity Type'}
                  </label>
                  <select
                    value={evType}
                    onChange={(e) => setEvType(e.target.value as EntityType)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm font-semibold text-ink"
                  >
                    <option value="event">{isHe ? 'אירוע / מפגש' : 'Event / Gathering'}</option>
                    <option value="workshop">{isHe ? 'סדנה / שיעור קבוע' : 'Workshop / Class'}</option>
                    <option value="service">{isHe ? 'סשן אישי / טיפול' : '1-on-1 Session / Service'}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'תזמון' : 'Timing Mode'}
                  </label>
                  <select
                    value={evScheduleKind}
                    onChange={(e) => setEvScheduleKind(e.target.value as 'dated' | 'weekly')}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm font-semibold text-ink"
                  >
                    <option value="dated">{isHe ? 'תאריך ספציפי' : 'Specific Date'}</option>
                    <option value="weekly">{isHe ? 'קבוע מדי שבוע' : 'Weekly Recurring'}</option>
                  </select>
                </div>

                {evScheduleKind === 'dated' ? (
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ink">
                      {isHe ? 'תאריך האירוע' : 'Event Date'}
                    </label>
                    <input
                      type="date"
                      value={evDate}
                      onChange={(e) => setEvDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm text-ink"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ink">
                      {isHe ? 'יום בשבוע' : 'Day of Week'}
                    </label>
                    <select
                      value={evDayOfWeek}
                      onChange={(e) => setEvDayOfWeek(Number(e.target.value))}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm font-semibold text-ink"
                    >
                      {DAY_NAMES_EN.map((d, idx) => (
                        <option key={d} value={idx}>
                          {isHe ? DAY_NAMES_HE[idx] : d}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ink">
                      {isHe ? 'שעת התחלה' : 'Start Time'}
                    </label>
                    <input
                      type="time"
                      value={evStartTime}
                      onChange={(e) => setEvStartTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-rule text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ink">
                      {isHe ? 'שעת סיום' : 'End Time'}
                    </label>
                    <input
                      type="time"
                      value={evEndTime}
                      onChange={(e) => setEvEndTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-rule text-sm text-ink"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'מחיר למשתתף' : 'Price per Guest'}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={evPrice}
                      disabled={evCurrency === 'FREE' || evCurrency === 'CONTACT'}
                      onChange={(e) => setEvPrice(Number(e.target.value) || 0)}
                      className="w-28 px-3 py-2 rounded-xl bg-white border border-rule text-sm text-ink disabled:opacity-50"
                    />
                    <select
                      value={evCurrency}
                      onChange={(e) =>
                        setEvCurrency(e.target.value as typeof evCurrency)
                      }
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-rule text-xs font-bold text-ink"
                    >
                      <option value="INR">₹ INR</option>
                      <option value="ILS">₪ ILS</option>
                      <option value="USD">$ USD</option>
                      <option value="FREE">{isHe ? 'חינם / דאנה' : 'Free / Donation'}</option>
                      <option value="CONTACT">{isHe ? 'פרטים בוואטסאפ' : 'Contact for Price'}</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'תמונה / פוסטר לאירוע (אופציונלי)' : 'Event Poster Image (Optional)'}
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-2 rounded-xl bg-white border border-rule text-xs font-bold text-ink cursor-pointer shrink-0 inline-flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5 text-accent" />
                      <span>{isHe ? 'העלאה' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          void handleSecureImageUpload(e.target.files?.[0], (dataUrl) => {
                            setEvImageUrl(dataUrl);
                          });
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={evImageUrl}
                      onChange={(e) => setEvImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-rule text-xs text-ink"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'תיאור האירוע (עברית)' : 'Description (Hebrew)'}
                  </label>
                  <textarea
                    rows={2}
                    value={evDescHe}
                    onChange={(e) => setEvDescHe(e.target.value)}
                    placeholder={isHe ? 'מה מחכה למשתתפים, מה להביא...' : 'Hebrew details...'}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm text-ink"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">
                    {isHe ? 'תיאור האירוע (English)' : 'Description (English)'}
                  </label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={evDescEn}
                    onChange={(e) => setEvDescEn(e.target.value)}
                    placeholder="What to expect, what to bring..."
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-rule text-sm text-ink"
                  />
                </div>
              </div>

              {/* Optional Per-Event Calendly Availability */}
              {!isNonAppointmentCategory && (
                <div className="pt-2 space-y-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={evUseCalendly}
                      onChange={(e) => {
                        setEvUseCalendly(e.target.checked);
                        setEvAvailability((prev) => ({ ...prev, enabled: e.target.checked }));
                      }}
                      className="w-4 h-4 rounded text-accent"
                    />
                    <span className="text-xs sm:text-sm font-bold text-ink">
                      {isHe
                        ? 'הפעלת בחירת סלוטים וזמינויות (Calendly) עבור פעילות זו'
                        : 'Enable slot-based availability (Calendly) for this session/workshop'}
                    </span>
                  </label>

                  {evUseCalendly && (
                    <AvailabilityConfigurator
                      lang={lang}
                      hideToggle
                      availableDays={evAvailableDays}
                      availability={{ ...evAvailability, enabled: true }}
                      onChange={(nextDays, nextCfg, nextSlots) => {
                        setEvAvailableDays(nextDays);
                        setEvAvailability({ ...nextCfg, enabled: true });
                        setEvTimeSlots(nextSlots);
                      }}
                    />
                  )}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="hallmark-btn-primary text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {editingEventId
                      ? isHe
                        ? 'שמירת שינויים באירוע'
                        : 'Update Event'
                      : isHe
                        ? 'פרסום אירוע ושיוך לעסק'
                        : 'Publish Event to My Business'}
                  </span>
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-rule">
            <button
              type="button"
              onClick={() => setActiveStep('services')}
              className="px-4 py-2 rounded-xl border border-rule text-sm font-semibold text-ink-2 hover:text-ink"
            >
              {isHe ? 'חזרה לשלב 3' : 'Back'}
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowLivePreview(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rule-strong bg-white text-sm font-bold text-ink hover:bg-paper-2"
              >
                <Eye className="w-4 h-4 text-accent" />
                <span>{isHe ? 'צפייה בדף הנחיתה שלי' : 'Preview My Landing Page'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveBusinessPage(true)}
                className="hallmark-btn-primary text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{isHe ? 'שמירת כל פרטי העסק' : 'Save Business Page'}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 1:1 Live Preview Modal of the Business Landing Page */}
      {showLivePreview && (
        <BusinessProfileModal
          business={assembledBusiness}
          lang={lang}
          onClose={() => setShowLivePreview(false)}
          onBookSlot={() => setShowLivePreview(false)}
          relatedEvents={businessEvents}
          isAdmin={false}
        />
      )}
    </div>
  );
};
