import { BusinessPlanTier, CommunityBusiness, Language, LuzEntity } from '../types/luz';

export const LANDING_PAGE_SETUP_FEE_INR = 1000;
export const BILLING_LAUNCH_DATE = '2026-12-01';
export const WADO_BILLING_WHATSAPP_PHONE = '972508878902';

/**
 * Only the 6 Featured Local Businesses + 9 Big International Tier 1 Businesses
 * have a dedicated Landing Page by default. All others require request/payment.
 */
export const TIER1_INCLUDED_LANDING_IDS = new Set<string>([
  // 6 Local Featured
  'prod-biz-gurukul-veda-life',
  'prod-biz-equani-amey',
  'prod-biz-hatha-yoga-vicky-patnem',
  'prod-biz-sanctuary-sauna-icebath',
  'prod-biz-jnana-kanda',
  'prod-biz-mor-mindbody-coach',
  // 9 Big International Tier 1
  'prod-biz-ciarans-palolem',
  'prod-biz-simrose-agonda',
  'prod-biz-palm-trees-ayurveda',
  'prod-biz-kranti-yoga-patnem',
  'prod-biz-bhakti-kutir-colomb',
  'prod-biz-art-resort-palolem',
  'prod-biz-cuba-patnem',
  'prod-biz-roundcube-patnem',
  'prod-biz-earth-yoga-village',
]);

export function hasDedicatedLandingPage(biz?: CommunityBusiness | null): boolean {
  if (!biz) return false;
  return (
    TIER1_INCLUDED_LANDING_IDS.has(biz.id) ||
    Boolean(biz.setupFeePaid) ||
    Boolean(biz.isFoundingPartner)
  );
}

export interface PlanDefinition {
  id: BusinessPlanTier;
  labelHe: string;
  labelEn: string;
  monthlyPriceInr: number;
  seasonPriceInr: number;
  maxEventsPerMonth: number;
  badgeHe: string;
  badgeEn: string;
  featuresHe: string[];
  featuresEn: string[];
}

export const PLAN_DEFINITIONS: Record<BusinessPlanTier, PlanDefinition> = {
  free: {
    id: 'free',
    labelHe: 'Starter (Freemium)',
    labelEn: 'Starter (Freemium)',
    monthlyPriceInr: 0,
    seasonPriceInr: 0,
    maxEventsPerMonth: 5,
    badgeHe: 'חינם · עד 5 אירועים בחודש',
    badgeEn: 'Free · Up to 5 events/mo',
    featuresHe: [
      'דף נחיתה דו-לשוני (עברית + אנגלית) תחת wado.world',
      'יומן תיאום תורים עצמאי (Calendly) ב-0% עמלה',
      'ייחוס לידים לוואטסאפ עם קוד #WADO-XXXX',
      'עד 5 אירועים או סדנאות בחודש בחינם',
      'ניהול עצמי ב-Host Studio דרך Gmail',
    ],
    featuresEn: [
      'Bilingual Business Landing Page (EN + HE) on wado.world',
      'Self-booking Calendly slot picker with 0% commission',
      'WhatsApp lead attribution tagged #WADO-XXXX',
      'Up to 5 free events or workshops per month',
      'Self-service Host Studio access via Google Sign-In',
    ],
  },
  pro: {
    id: 'pro',
    labelHe: 'Partner Pro',
    labelEn: 'Partner Pro',
    monthlyPriceInr: 999,
    seasonPriceInr: 3500,
    maxEventsPerMonth: 20,
    badgeHe: 'פופולרי למורים ומטפלים · עד 20 אירועים',
    badgeEn: 'Popular · Up to 20 events/mo',
    featuresHe: [
      'הכול ממסלול Starter + עד 20 אירועים בחודש',
      'עדיפות בהפניות Reply Radar בקבוצות דרום גואה',
      'שיבוץ שיעורים וסדנאות חוזרים (Recurring)',
      'תג Verified Partner ובולטות בקטגוריה',
      'קישורי המרה חיצוניים (תפריט / תשלום / קבוצת וואטסאפ)',
    ],
    featuresEn: [
      'Everything in Starter + up to 20 events/month',
      'Priority matching in WADO Reply Radar across community groups',
      'Recurring weekly class & workshop schedules',
      'Verified Partner badge & category highlight',
      'External conversion links (Menu, Payment, WhatsApp Group)',
    ],
  },
  venue: {
    id: 'venue',
    labelHe: 'Flagship Venue / Retreat',
    labelEn: 'Flagship Venue / Retreat',
    monthlyPriceInr: 2499,
    seasonPriceInr: 8500,
    maxEventsPerMonth: Infinity,
    badgeHe: 'ריזורטים ומתחמים · ללא הגבלה',
    badgeEn: 'Resorts & Hubs · Unlimited',
    featuresHe: [
      'אירועים, סדנאות והופעות ללא הגבלה',
      'שירות Concierge: "שלחו פוסטר בוואטסאפ — אנחנו מעלים דו-לשונית"',
      'סלוט Spotlight שבועי בסיכום הקהילה היומי (Daily Digest)',
      'ריבוי מנחים ומורים אורחים תחת דף מתחם אחד',
      'דוח ROI חודשי לוואטסאפ (צפיות, קליקים ולידים #WADO-XXXX)',
    ],
    featuresEn: [
      'Unlimited events, workshops, retreats & live nights',
      'Concierge Publishing: Send a poster on WhatsApp, we publish EN+HE',
      'Weekly Spotlight slot in WADO Daily Community Digest',
      'Multi-instructor support under one unified venue hub',
      'Monthly WhatsApp ROI report (views, clicks & #WADO-XXXX leads)',
    ],
  },
};

export function resolveBusinessPlanTier(biz?: CommunityBusiness | null): BusinessPlanTier {
  if (!biz?.planTier) return 'free';
  return biz.planTier;
}

/**
 * Counts how many events a business has in the current calendar month (YYYY-MM).
 */
export function getBusinessMonthlyEventUsage(
  businessId: string,
  entities: LuzEntity[]
): { used: number; limit: number; remaining: number; isLimitReached: boolean } {
  const nowMonth = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
  const matching = entities.filter((e) => {
    if (e.businessId !== businessId) return false;
    if (e.moderationStatus === 'archived') return false;
    // Count dated events in current month, or active recurring weekly events
    if (e.date) return e.date.slice(0, 7) === nowMonth;
    return true;
  });
  return {
    used: matching.length,
    limit: 5,
    remaining: Math.max(0, 5 - matching.length),
    isLimitReached: matching.length >= 5,
  };
}

export function getBusinessQuotaStatus(
  business: CommunityBusiness | null | undefined,
  entities: LuzEntity[]
) {
  const tier = resolveBusinessPlanTier(business);
  const plan = PLAN_DEFINITIONS[tier];
  const base = business ? getBusinessMonthlyEventUsage(business.id, entities) : { used: 0 };
  const limit = plan.maxEventsPerMonth;
  const remaining = limit === Infinity ? Infinity : Math.max(0, limit - base.used);
  const isLimitReached = limit !== Infinity && base.used >= limit;

  return {
    tier,
    plan,
    used: base.used,
    limit,
    remaining,
    isLimitReached,
  };
}

export function buildBillingWhatsAppUrl(params: {
  lang: Language;
  intent: 'setup_page' | 'upgrade_pro' | 'upgrade_venue' | 'season_pass';
  businessName?: string;
  businessId?: string;
  ownerEmail?: string;
}): string {
  const { lang, intent, businessName, businessId, ownerEmail } = params;
  const isHe = lang === 'he';
  const bizLabel = businessName
    ? ` (${businessName}${businessId ? ` · ID: ${businessId}` : ''}${ownerEmail ? ` · ${ownerEmail}` : ''})`
    : '';

  const text = (() => {
    switch (intent) {
      case 'setup_page':
        return isHe
          ? `היי צוות WADO! אשמח להקים דף נחיתה עסקי ב-wado.world (₹1,000 חד-פעמי)${bizLabel}.`
          : `Hi WADO Team! I'd like to set up a Business Landing Page on wado.world (₹1,000 one-time)${bizLabel}.`;
      case 'upgrade_pro':
        return isHe
          ? `היי צוות WADO! אשמח לשדרג למסלול Partner Pro (₹999/חודש · עד 20 אירועים)${bizLabel}.`
          : `Hi WADO Team! I'd like to upgrade to Partner Pro (₹999/mo · up to 20 events)${bizLabel}.`;
      case 'upgrade_venue':
        return isHe
          ? `היי צוות WADO! אשמח לשדרג למסלול Flagship Venue (₹2,499/חודש · ללא הגבלה)${bizLabel}.`
          : `Hi WADO Team! I'd like to upgrade to Flagship Venue (₹2,499/mo · unlimited events)${bizLabel}.`;
      case 'season_pass':
        return isHe
          ? `היי צוות WADO! אשמח לפרטים על כרטיס עונה מלא (Season Pass) בדרום גואה${bizLabel}.`
          : `Hi WADO Team! I'd like details on a full Season Pass in South Goa${bizLabel}.`;
    }
  })();

  return `https://wa.me/${WADO_BILLING_WHATSAPP_PHONE}?text=${encodeURIComponent(text)}`;
}
