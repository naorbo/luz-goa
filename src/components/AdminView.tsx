import React, { useState, useMemo } from 'react';
import {
  Activity,
  Copy,
  Check,
  RefreshCw,
  MessageSquare,
  Database,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Users,
  ShieldCheck,
  FlaskConical,
  Briefcase,
  Bell,
  Mail,
  Webhook,
  Send,
  Hash,
  Save,
  Sparkles,
  BarChart3,
  TrendingUp,
  Eye,
  MousePointerClick,
  Share2,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  LuzEntity,
  CommunityBusiness,
  BookingRecord,
  YouthCenterFamily,
  Language,
  AppEnvironment,
  LeadReferralEvent,
  NotificationChannelsConfig,
  ClickAnalyticsEvent,
} from '../types/luz';
import { generateWhatsAppDigest } from '../utils/calendarAndParser';
import {
  ChannelDispatchResult,
  getActionTypeLabel,
  sendTestAlertAllChannels,
  hasValidPublisherPhone,
} from '../utils/referralAndAlerts';
import {
  aggregateProviderExposure,
  aggregateEventExposure,
  formatProviderExposureWhatsAppMessage,
  formatEventExposureWhatsAppMessage,
  ProviderExposureStats,
  EventExposureStats,
} from '../utils/clickAnalytics';
import {
  GOOGLE_APPS_SCRIPT_CODE,
  isGoogleAppsScriptUrl,
} from '../utils/appsScriptTemplate';
import {
  loadActiveFirebaseConfig,
  parseFirebaseConfigSnippet,
  saveRuntimeFirebaseConfig,
} from '../config/firebase';
import {
  ALL_LUZ_COLLECTIONS,
  seedEnvironmentToFirestore,
  SeedSyncReport,
} from '../services/firestoreService';
import { enforceRateLimit } from '../utils/securityGuard';

interface AdminViewProps {
  entities: LuzEntity[];
  businesses: CommunityBusiness[];
  onUpdateBusiness?: (biz: CommunityBusiness) => void;
  bookings: BookingRecord[];
  families: YouthCenterFamily[];
  referrals: LeadReferralEvent[];
  analytics?: ClickAnalyticsEvent[];
  onClearAnalytics?: () => void;
  notificationConfig: NotificationChannelsConfig;
  lang: Language;
  appEnv: AppEnvironment;
  firestoreStatus?: 'disconnected' | 'connecting' | 'live' | 'error';
  firestoreProjectId?: string;
  onFirebaseConfigChanged?: () => void;
  onToggleProviderSync: (entityId: string) => void;
  onUpdateNotificationConfig: (config: NotificationChannelsConfig) => void;
}

const SUPABASE_SCHEMA_SQL = `-- LUZ Goa Community OS — Supabase & Lovable Database Schema (PROD + TEST)
create table public.luz_entities (
  id uuid primary key default gen_random_uuid(),
  environment text not null default 'prod' check (environment in ('prod', 'test')),
  type text not null check (type in ('event', 'workshop', 'service', 'rental')),
  title_he text not null,
  title_en text not null,
  description_he text,
  description_en text,
  area text not null,
  location_details text,
  host_name text not null,
  host_phone text not null,
  preferred_contact_lang text default 'he',
  price_amount numeric default 0,
  price_currency text default 'INR',
  ingestion_source text default 'web',
  date date,
  start_time text,
  end_time text,
  day_of_week int,
  week_cycle text default 'all',
  time_slots jsonb default '[]'::jsonb,
  booked_slots jsonb default '{}'::jsonb,
  calendar_sync_status text default 'connected',
  available_from date,
  available_to date,
  bedrooms int,
  has_fiber_wifi boolean default true,
  has_power_backup boolean default true,
  created_at timestamptz default now()
);

create table public.luz_businesses (
  id uuid primary key default gen_random_uuid(),
  environment text not null default 'prod' check (environment in ('prod', 'test')),
  category text not null check (category in (
    'body_therapy',
    'beauty_cosmetics',
    'tattoo_art',
    'fitness_martial',
    'food_culinary',
    'kids_education',
    'transport_local',
    'pro_services'
  )),
  specialty_he text not null,
  specialty_en text not null,
  business_name_he text not null,
  business_name_en text not null,
  owner_name_he text not null,
  owner_name_en text not null,
  bio_he text,
  bio_en text,
  area text not null,
  location_details_he text,
  home_visit_available boolean default false,
  phone text not null,
  preferred_contact_lang text default 'he',
  instagram_handle text,
  website_url text,
  whatsapp_group_url text,
  services_menu jsonb default '[]'::jsonb,
  available_days jsonb default '[1,2,3,4,5]'::jsonb,
  time_slots jsonb default '[]'::jsonb,
  booked_slots jsonb default '{}'::jsonb,
  verified_community_member boolean default true,
  created_at timestamptz default now()
);

create table public.luz_bookings (
  id uuid primary key default gen_random_uuid(),
  referral_code text,
  environment text not null default 'prod' check (environment in ('prod', 'test')),
  entity_id text not null,
  entity_type text not null,
  customer_name text not null,
  customer_phone text not null,
  participants_count int default 1,
  selected_date date,
  selected_slot text,
  selected_service_offer text,
  rental_from date,
  rental_to date,
  reminder_channel text default 'both',
  created_at timestamptz default now()
);

create table public.luz_referrals (
  id uuid primary key default gen_random_uuid(),
  referral_code text not null,
  environment text not null default 'prod' check (environment in ('prod', 'test')),
  action_type text not null,
  provider_id text not null,
  provider_name_he text not null,
  provider_name_en text not null,
  owner_or_host_name text not null,
  provider_phone text not null,
  provider_category_or_type text,
  area text not null,
  provider_contact_lang text default 'he',
  customer_name text,
  customer_phone text,
  service_or_date_summary text,
  channels_dispatched jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- ZERO-TRUST ROW LEVEL SECURITY (RLS) & PARAMETERIZED QUERIES ONLY (NO STRING CONCATENATION)
alter table public.luz_entities enable row level security;
alter table public.luz_businesses enable row level security;
alter table public.luz_bookings enable row level security;
alter table public.luz_referrals enable row level security;`;

export const AdminView: React.FC<AdminViewProps> = ({
  entities,
  businesses,
  onUpdateBusiness,
  bookings,
  families,
  referrals,
  analytics = [],
  onClearAnalytics,
  notificationConfig,
  lang,
  appEnv,
  firestoreStatus = 'disconnected',
  firestoreProjectId = '',
  onFirebaseConfigChanged,
  onToggleProviderSync,
  onUpdateNotificationConfig,
}) => {
  const isHe = lang === 'he';
  const [digestType, setDigestType] = useState<'user_weekly' | 'admin_system'>('admin_system');
  const [copiedDigest, setCopiedDigest] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [showSqlModal, setShowSqlModal] = useState(false);

  // Click Analytics & Provider Exposure State
  const [analyticsSubTab, setAnalyticsSubTab] = useState<'providers' | 'events' | 'stream' | 'host_activity'>('providers');
  const [providerSearch, setProviderSearch] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [copiedReportId, setCopiedReportId] = useState<string | null>(null);
  const [ownerEmailDrafts, setOwnerEmailDrafts] = useState<Record<string, string>>({});
  const [savedOwnerBizId, setSavedOwnerBizId] = useState<string | null>(null);
  const [copiedOnboardingBizId, setCopiedOnboardingBizId] = useState<string | null>(null);

  const providerActivityEvents = useMemo(() => {
    return analytics.filter((e) => String(e.eventType || '').startsWith('provider_'));
  }, [analytics]);

  const providerStats = useMemo(() => {
    return aggregateProviderExposure(analytics, businesses);
  }, [analytics, businesses]);

  const eventStats = useMemo(() => {
    return aggregateEventExposure(analytics, entities);
  }, [analytics, entities]);

  const totalAnalyticsClicks = analytics.length;
  const totalDirectWhatsAppClicks = useMemo(() => {
    return analytics.filter(
      (e) => e.eventType === 'whatsapp_direct_click' || e.eventType === 'business_whatsapp_click'
    ).length;
  }, [analytics]);

  const totalCardOpens = useMemo(() => {
    return analytics.filter(
      (e) =>
        e.eventType === 'event_card_click' ||
        e.eventType === 'business_card_click' ||
        e.eventType === 'modal_open'
    ).length;
  }, [analytics]);

  const totalGroupJoins = useMemo(() => {
    return analytics.filter((e) => e.eventType === 'whatsapp_group_click').length;
  }, [analytics]);

  const platformCtr = useMemo(() => {
    if (totalCardOpens === 0) return totalDirectWhatsAppClicks > 0 ? 100 : 0;
    return Number(((totalDirectWhatsAppClicks / totalCardOpens) * 100).toFixed(1));
  }, [totalDirectWhatsAppClicks, totalCardOpens]);

  const filteredProviderStats = useMemo(() => {
    if (!providerSearch.trim()) return providerStats;
    const q = providerSearch.toLowerCase();
    return providerStats.filter(
      (p) =>
        p.businessNameHe.toLowerCase().includes(q) ||
        p.businessNameEn.toLowerCase().includes(q) ||
        p.ownerNameHe.toLowerCase().includes(q) ||
        p.phone.includes(q)
    );
  }, [providerStats, providerSearch]);

  const filteredEventStats = useMemo(() => {
    if (!eventSearch.trim()) return eventStats;
    const q = eventSearch.toLowerCase();
    return eventStats.filter(
      (ev) =>
        ev.titleHe.toLowerCase().includes(q) ||
        ev.titleEn.toLowerCase().includes(q) ||
        ev.hostName.toLowerCase().includes(q) ||
        ev.hostPhone.includes(q)
    );
  }, [eventStats, eventSearch]);

  const handleCopyProviderReport = (stat: ProviderExposureStats) => {
    const text = formatProviderExposureWhatsAppMessage(stat, lang);
    navigator.clipboard.writeText(text);
    setCopiedReportId(stat.providerId);
    setTimeout(() => setCopiedReportId(null), 2500);
  };

  const handleCopyEventReport = (stat: EventExposureStats) => {
    const text = formatEventExposureWhatsAppMessage(stat, lang);
    navigator.clipboard.writeText(text);
    setCopiedReportId(stat.eventId);
    setTimeout(() => setCopiedReportId(null), 2500);
  };

  // Cloud Firestore Configuration & Seed Migration State
  const [firebaseSnippet, setFirebaseSnippet] = useState<string>(() => {
    const existing = loadActiveFirebaseConfig();
    return existing ? JSON.stringify(existing, null, 2) : '';
  });
  const [firebaseConfigSavedMsg, setFirebaseConfigSavedMsg] = useState<string | null>(null);
  const [firebaseConfigError, setFirebaseConfigError] = useState<string | null>(null);
  const [seedingFirestore, setSeedingFirestore] = useState(false);
  const [seedReport, setSeedReport] = useState<SeedSyncReport | null>(null);
  const [showFutureArchitecture, setShowFutureArchitecture] = useState(false);

  const [draftConfig, setDraftConfig] = useState<NotificationChannelsConfig>(notificationConfig);
  const [savedConfigNotice, setSavedConfigNotice] = useState(false);
  const [testingAlerts, setTestingAlerts] = useState(false);
  const [testResults, setTestResults] = useState<ChannelDispatchResult[] | null>(null);
  const [copiedWebhookSample, setCopiedWebhookSample] = useState(false);
  const [copiedAppsScript, setCopiedAppsScript] = useState(false);
  const [showAppsScriptGuide, setShowAppsScriptGuide] = useState(false);

  const isAppsScriptConnected = isGoogleAppsScriptUrl(draftConfig.webhookUrl);

  const handleSaveFirebaseConfig = () => {
    const rl = enforceRateLimit('auth_attempt');
    if (!rl.allowed) {
      setFirebaseConfigError((isHe ? rl.errorHe : rl.errorEn) || 'Rate limit exceeded');
      return;
    }
    setFirebaseConfigError(null);
    setFirebaseConfigSavedMsg(null);
    if (!firebaseSnippet.trim()) {
      saveRuntimeFirebaseConfig(null);
      onFirebaseConfigChanged?.();
      setFirebaseConfigSavedMsg(
        isHe
          ? 'הגדרות Firebase המקומיות נוקו (המערכת עובדת על אחסון מקומי).'
          : 'Cleared custom Firebase config (running on local storage fallback).'
      );
      return;
    }
    const parsed = parseFirebaseConfigSnippet(firebaseSnippet);
    if (!parsed) {
      setFirebaseConfigError(
        isHe
          ? 'לא הצלחנו לחלץ apiKey ו-projectId. הדבק את הקוד מ-Firebase Console (const firebaseConfig = {...}) או JSON.'
          : 'Could not extract apiKey and projectId. Paste the firebaseConfig object or JSON from Firebase Console.'
      );
      return;
    }
    saveRuntimeFirebaseConfig(parsed);
    setFirebaseSnippet(JSON.stringify(parsed, null, 2));
    onFirebaseConfigChanged?.();
    setFirebaseConfigSavedMsg(
      isHe
        ? `חובר בהצלחה לפרויקט Firebase: ${parsed.projectId}`
        : `Connected to Firebase project: ${parsed.projectId}`
    );
  };

  const handleSeedCurrentEnvironment = async () => {
    setSeedingFirestore(true);
    setSeedReport(null);
    try {
      const report = await seedEnvironmentToFirestore(appEnv, {
        entities,
        businesses,
        bookings,
        families,
        referrals,
      });
      setSeedReport(report);
    } finally {
      setSeedingFirestore(false);
    }
  };

  const handleCopyAppsScriptCode = () => {
    navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
    setCopiedAppsScript(true);
    setTimeout(() => setCopiedAppsScript(false), 3000);
  };

  const digestText = generateWhatsAppDigest(
    entities,
    families,
    bookings,
    digestType,
    lang,
    businesses,
    appEnv,
    referrals.length
  );

  const handleCopyDigest = () => {
    navigator.clipboard.writeText(digestText);
    setCopiedDigest(true);
    setTimeout(() => setCopiedDigest(false), 2500);
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateNotificationConfig(draftConfig);
    setSavedConfigNotice(true);
    setTimeout(() => setSavedConfigNotice(false), 2500);
  };

  const handleSendTestAlert = async () => {
    onUpdateNotificationConfig(draftConfig);
    setTestingAlerts(true);
    setTestResults(null);
    try {
      const res = await sendTestAlertAllChannels(draftConfig, appEnv, lang);
      setTestResults(res);
    } finally {
      setTestingAlerts(false);
    }
  };

  const handleCopySamplePayload = () => {
    const sample = JSON.stringify(
      {
        event: 'luz.provider_referral',
        referralCode: 'WADO-1026-A8F2',
        environment: 'prod',
        actionType: 'whatsapp_click',
        actionLabelHe: 'פנייה ישירה בוואטסאפ לספק',
        provider: {
          nameHe: 'סולי — ריברסינג וטיפול רגשי (CBT)',
          ownerOrHost: 'סולי',
          phone: '+66 64 094 9859',
          area: 'Patnem',
          contactLang: 'he',
        },
        customer: {
          name: 'אורח/ת בקהילה',
          phone: '+972-52-000-0000',
        },
      },
      null,
      2
    );
    navigator.clipboard.writeText(sample);
    setCopiedWebhookSample(true);
    setTimeout(() => setCopiedWebhookSample(false), 2500);
  };

  const hourlyServices = entities.filter((e) => e.type === 'service');
  const scrapedOrDmCount = entities.filter(
    (e) => e.ingestionSource === 'scraper' || e.ingestionSource === 'whatsapp_dm'
  ).length;
  const webCount = entities.filter((e) => e.ingestionSource === 'web').length;

  return (
    <div className="space-y-6 animate-reveal">
      {/* Top Bar: System Pipeline Health & Lovable/Supabase Schema Export */}
      <div className="bg-canopy-900 text-sand-50 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl md:text-3xl font-bold">
              {isHe
                ? 'לוח בקרה למנהל מערכת, לידים ו-Digest'
                : 'WADO System Manager, Referrals & Digest'}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                appEnv === 'prod'
                  ? 'bg-canopy-800 text-green-300 border border-canopy-700'
                  : 'bg-ochre-500 text-canopy-950'
              }`}
            >
              {appEnv === 'prod' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <FlaskConical className="w-3.5 h-3.5" />
              )}
              {appEnv === 'prod' ? 'PROD (Real Data)' : 'TEST (Demo Sandbox)'}
            </span>
          </div>
          <p className="text-xs md:text-sm text-sand-200">
            {isHe
              ? 'התראות בזמן אמת על כל פנייה לספק (#WADO-XXXX), ניהול ערוצי Google Apps Script / טלגרם / אימייל והפקת Digest שבועי'
              : 'Real-time provider referral alerts (#WADO-XXXX), Google Apps Script / Telegram / Email routing, and weekly digests'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-terracotta-500/20 border border-terracotta-400/40 text-xs flex items-center gap-2 tabular-nums text-sand-50 font-semibold">
            <Bell className="w-3.5 h-3.5 text-ochre-400" />
            <span>
              {isHe ? 'פניות לספקים:' : 'Provider Leads:'} {referrals.length}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-canopy-800 border border-canopy-700 text-xs flex items-center gap-2 tabular-nums">
            <Briefcase className="w-3.5 h-3.5 text-ochre-400" />
            <span>
              {isHe ? 'בעלי עסקים:' : 'Businesses:'} {businesses.length}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-canopy-800 border border-canopy-700 text-xs flex items-center gap-2 tabular-nums">
            <span>
              {isHe ? 'מקור הזנה:' : 'Ingestion:'} {webCount} Web / {scrapedOrDmCount} WhatsApp
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSqlModal(!showSqlModal)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ochre-500 text-canopy-950 font-bold text-xs hover:bg-ochre-400 transition-colors"
          >
            <Database className="w-4 h-4" />
            {isHe ? 'סכמת SQL ל-Supabase / Lovable' : 'Supabase / Lovable SQL Schema'}
          </button>
        </div>
      </div>

      {/* Collapsible SQL Schema Box */}
      {showSqlModal && (
        <div className="bg-canopy-950 text-sand-100 rounded-2xl p-5 border border-canopy-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ochre-400">
              {isHe
                ? 'כולל טבלאות luz_entities, luz_businesses, luz_bookings ו-luz_referrals עם הפרדת סביבות:'
                : 'Includes luz_entities, luz_businesses, luz_bookings, and luz_referrals:'}
            </span>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-canopy-800 text-xs font-medium text-sand-50 hover:bg-canopy-700"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSql ? (isHe ? 'הועתק!' : 'Copied!') : isHe ? 'העתק SQL' : 'Copy SQL'}
            </button>
          </div>
          <pre
            className="text-xs font-mono text-sand-200 overflow-x-auto p-3 rounded-xl bg-black/40 max-h-60"
            dir="ltr"
          >
            {SUPABASE_SCHEMA_SQL}
          </pre>
        </div>
      )}

      {/* CLOUD FIRESTORE, FUTURE ENTITIES & FLY.IO WHATSAPP LISTENER CONTROL CENTER */}
      <div className="bg-white rounded-2xl border border-sand-300 p-6 space-y-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-sand-200 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Database className="w-5 h-5 text-terracotta-500" />
              <h3 className="font-display text-xl font-bold text-canopy-900">
                {isHe
                  ? 'תשתית Google Cloud Firestore, SEO ו-Listener וואטסאפ (Fly.io)'
                  : 'Google Cloud Firestore, SEO & Fly.io WhatsApp Listener Hub'}
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  firestoreStatus === 'live'
                    ? 'bg-green-100 text-green-800 border border-green-300'
                    : firestoreStatus === 'connecting'
                    ? 'bg-ochre-100 text-ochre-800 border border-ochre-300'
                    : firestoreStatus === 'error'
                    ? 'bg-red-100 text-red-800 border border-red-300'
                    : 'bg-sand-200 text-canopy-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    firestoreStatus === 'live'
                      ? 'bg-green-600'
                      : firestoreStatus === 'connecting'
                      ? 'bg-ochre-500 animate-pulse'
                      : firestoreStatus === 'error'
                      ? 'bg-red-600'
                      : 'bg-canopy-400'
                  }`}
                />
                {firestoreStatus === 'live'
                  ? `Firestore LIVE (${firestoreProjectId})`
                  : firestoreStatus === 'connecting'
                  ? `Connecting (${firestoreProjectId})...`
                  : firestoreStatus === 'error'
                  ? 'Firestore Error (Fallback Active)'
                  : isHe
                  ? 'אחסון מקומי פעיל (ממתין לחיבור פרויקט Firebase)'
                  : 'Local Storage Active (Awaiting Firebase Config)'}
              </span>
            </div>
            <p className="text-xs text-canopy-600">
              {isHe
                ? 'סנכרון בזמן אמת (onSnapshot) עם תמיכה בעבודה אופליין, הפרדת סביבות מוחלטת (/envs/prod ו-/envs/test), ומוכנות מלאה ל-10 קולקשנים קיימים ועתידיים.'
                : 'Real-time onSnapshot sync with offline persistence, strict /envs/prod & /envs/test isolation, and 10 active & future collections.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://luz-goa-scraper-naor.fly.dev/qr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-canopy-900 text-sand-50 hover:bg-canopy-800 text-xs font-bold transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5 text-ochre-400" />
              {isHe ? 'מסך QR ל-Listener ב-Fly.io' : 'Fly.io WhatsApp QR Scanner'}
            </a>
            <button
              type="button"
              onClick={() => setShowFutureArchitecture(!showFutureArchitecture)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sand-100 hover:bg-sand-200 text-canopy-900 border border-sand-300 text-xs font-bold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-terracotta-500" />
              {isHe
                ? `מבנה 10 קולקשנים (קיימים + עתידיים)`
                : `10 Collections Schema (Active + Future)`}
            </button>
          </div>
        </div>

        {/* Firebase Web Config Paste & 1-Click Seed Upload */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-2.5">
            <label className="block text-xs font-bold text-canopy-800">
              {isHe
                ? 'הדבק כאן את ה-firebaseConfig מהקונסול של Firebase (JSON או קוד JS מלא):'
                : 'Paste your firebaseConfig from Firebase Console (JSON or JS snippet):'}
            </label>
            <textarea
              rows={5}
              dir="ltr"
              value={firebaseSnippet}
              onChange={(e) => setFirebaseSnippet(e.target.value)}
              placeholder={`{\n  "apiKey": "AIzaSy...",\n  "authDomain": "luz-goa.firebaseapp.com",\n  "projectId": "luz-goa",\n  "appId": "1:123456:web:abcdef"\n}`}
              className="w-full px-3.5 py-2.5 rounded-xl bg-sand-50 border border-sand-300 text-xs font-mono text-canopy-900 focus:outline-none focus:border-canopy-700"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSaveFirebaseConfig}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-canopy-900 text-sand-50 hover:bg-canopy-800 text-xs font-bold transition-colors"
              >
                <Save className="w-3.5 h-3.5 text-ochre-400" />
                {isHe ? 'שמור וחבר ל-Cloud Firestore' : 'Save & Connect Cloud Firestore'}
              </button>
              <button
                type="button"
                disabled={seedingFirestore}
                onClick={handleSeedCurrentEnvironment}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-500 text-white hover:bg-terracotta-600 text-xs font-bold transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${seedingFirestore ? 'animate-spin' : ''}`} />
                {seedingFirestore
                  ? isHe
                    ? 'מעלה נתונים ל-Firestore...'
                    : 'Uploading to Firestore...'
                  : isHe
                  ? `סנכרן והעלה את נתוני ${appEnv.toUpperCase()} לענן`
                  : `Seed & Sync ${appEnv.toUpperCase()} Data to Cloud`}
              </button>
            </div>
            {firebaseConfigSavedMsg && (
              <p className="text-xs font-bold text-green-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {firebaseConfigSavedMsg}
              </p>
            )}
            {firebaseConfigError && (
              <p className="text-xs font-bold text-red-600 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                {firebaseConfigError}
              </p>
            )}
            {seedReport && (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  seedReport.ok
                    ? 'bg-green-50 border-green-300 text-green-900'
                    : 'bg-red-50 border-red-300 text-red-900'
                }`}
              >
                {seedReport.ok ? (
                  <span>
                    {isHe
                      ? `הועלו בהצלחה ל-/envs/${seedReport.env} בפרויקט ${seedReport.projectId}: ${seedReport.counts.entities} אירועים/בתים, ${seedReport.counts.businesses} עסקים, ${seedReport.counts.bookings} הזמנות, ${seedReport.counts.families} משפחות ו-${seedReport.counts.referrals} לידים!`
                      : `Synced to /envs/${seedReport.env} (${seedReport.projectId}): ${seedReport.counts.entities} entities, ${seedReport.counts.businesses} businesses, ${seedReport.counts.bookings} bookings, ${seedReport.counts.families} families, ${seedReport.counts.referrals} referrals!`}
                  </span>
                ) : (
                  <span>
                    {seedReport.errorMessage}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-sand-50 rounded-xl border border-sand-200 p-4 space-y-2.5 text-xs">
            <div className="font-bold text-canopy-900 flex items-center justify-between">
              <span>
                {isHe ? 'סטטוס שירותים מחוברים (luzschedu@gmail.com)' : 'Connected Infrastructure Status'}
              </span>
              <span className="px-2 py-0.5 rounded bg-green-100 text-green-800 font-semibold text-[10px]">
                Ready
              </span>
            </div>
            <ul className="space-y-2 text-canopy-700">
              <li className="flex items-center justify-between gap-2">
                <span>1. Google Apps Script + Sheets CRM:</span>
                <span className="font-bold text-green-700">מחובר ופעיל (HTTP 200)</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>2. WhatsApp Group Listener (Fly.io):</span>
                <a
                  href="https://luz-goa-scraper-naor.fly.dev/health"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-terracotta-600 underline"
                  dir="ltr"
                >
                  luz-goa-scraper-naor.fly.dev
                </a>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>3. SEO, Sitemap, Geo Tags & JSON-LD:</span>
                <span className="font-bold text-green-700">פעיל דינמית + PWA</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>4. Firestore Security Rules & Indexes:</span>
                <span className="font-mono text-canopy-900" dir="ltr">
                  firestore.rules (10 cols)
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Collapsible 10-Collection Architecture (5 Active + 5 Future-Ready) */}
        {showFutureArchitecture && (
          <div className="pt-3 border-t border-sand-200 space-y-3">
            <h4 className="text-xs font-bold text-canopy-900">
              {isHe
                ? 'ארכיטקטורת נתונים מלאה ב-Firestore (/envs/{prod|test}/{collection}) עבור כל הישויות הקיימות והעתידיות:'
                : 'Complete Firestore Data Architecture (/envs/{prod|test}/{collection}) for Active & Future Entities:'}
            </h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {ALL_LUZ_COLLECTIONS.map((col) => (
                <div
                  key={col.id}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    col.phase === 'active'
                      ? 'bg-sand-50 border-canopy-700/30'
                      : 'bg-ochre-100/40 border-ochre-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <code className="font-mono font-bold text-canopy-950 text-[11px]" dir="ltr">
                      /{col.id}
                    </code>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        col.phase === 'active'
                          ? 'bg-canopy-900 text-green-300'
                          : 'bg-ochre-500 text-canopy-950'
                      }`}
                    >
                      {col.phase === 'active'
                        ? isHe
                          ? 'פעיל'
                          : 'Active'
                        : isHe
                        ? 'מוכן לעתיד'
                        : 'Future'}
                    </span>
                  </div>
                  <div className="font-bold text-canopy-900">
                    {isHe ? col.labelHe : col.labelEn}
                  </div>
                  <p className="text-[11px] text-canopy-600 leading-snug">
                    {isHe ? col.descHe : col.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* REAL-TIME PROVIDER REFERRAL ALERTS & ATTRIBUTION HUB */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Channel Configuration Card */}
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-7 bg-sand-50 rounded-2xl border border-sand-300 p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-canopy-900 flex items-center gap-2">
                <Bell className="w-5 h-5 text-terracotta-500" />
                {isHe
                  ? 'מרכז התראות לידים והפניות לספקים בזמן אמת'
                  : 'Real-Time Provider Referral Alerts Hub'}
              </h3>
              <p className="text-xs text-canopy-600 leading-relaxed">
                {isHe
                  ? 'בכל לחיצה על וואטסאפ של ספק, אתר חיצוני או קביעת תור — הספק מקבל הודעה ממותגת מ-WADO (#WADO-XXXX בעברית או באנגלית בהתאם לספק), ואתה מקבל התראה מיידית לערוצים הפעילים כאן.'
                  : 'Every provider WhatsApp click, website visit, or slot booking tags WADO (#WADO-XXXX) for the provider and sends you an instant alert.'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* 1. Google Apps Script / Webhook Channel (RECOMMENDED) */}
            <div className="p-4 rounded-xl bg-white border border-sand-300 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-canopy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.enableWebhook}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, enableWebhook: e.target.checked }))
                    }
                    className="rounded border-sand-300 text-terracotta-500 focus:ring-terracotta-500"
                  />
                  <Webhook className="w-4 h-4 text-ochre-600" />
                  <span>
                    {isHe
                      ? 'Google Apps Script (מומלץ — חינם + Google Sheets + Gmail) או Webhook'
                      : 'Google Apps Script Web App (Recommended) / Make Webhook'}
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyAppsScriptCode}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-sand-50 bg-canopy-800 hover:bg-canopy-700 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    {copiedAppsScript ? (
                      <Check className="w-3 h-3 text-ochre-400" />
                    ) : (
                      <Copy className="w-3 h-3 text-ochre-400" />
                    )}
                    {copiedAppsScript
                      ? isHe
                        ? 'קוד ה-Apps Script הועתק!'
                        : 'Apps Script Copied!'
                      : isHe
                      ? 'העתק קוד Google Apps Script מוכן'
                      : 'Copy Ready Apps Script'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAppsScriptGuide((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-canopy-700 hover:text-canopy-950 px-2 py-1 rounded-lg bg-sand-100 border border-sand-300"
                  >
                    {isHe ? 'איך מחברים ב-2 דק׳?' : '2-Min Setup'}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopySamplePayload}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-canopy-700 hover:text-canopy-950 px-2 py-1 rounded-lg bg-sand-100 border border-sand-300"
                  >
                    {copiedWebhookSample ? (
                      <Check className="w-3 h-3 text-canopy-700" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedWebhookSample ? 'JSON' : 'JSON'}
                  </button>
                </div>
              </div>

              {showAppsScriptGuide && (
                <div className="p-3 rounded-xl bg-sand-100 border border-sand-300 text-[11px] text-canopy-800 space-y-1 leading-relaxed">
                  <div className="font-bold text-canopy-900">
                    {isHe
                      ? 'חיבור Google Apps Script ב-4 צעדים קצרים (רץ מחשבון luzschedu@gmail.com):'
                      : '4-Step Google Apps Script Setup (Runs via luzschedu@gmail.com):'}
                  </div>
                  {isHe ? (
                    <>
                      <div>
                        1. פתחו את{' '}
                        <a
                          href="https://script.new"
                          target="_blank"
                          rel="noreferrer"
                          className="underline font-bold text-terracotta-600"
                        >
                          script.new
                        </a>{' '}
                        בחשבון <strong>luzschedu@gmail.com</strong> (או מתוך Google Sheet חדש) והדביקו את הקוד שהעתקתם.
                      </div>
                      <div>
                        2. בחרו למעלה בפונקציה <code className="font-mono">setupAndTestLuzAlerts</code>{' '}
                        ולחצו <strong>Run</strong> לאישור הרשאות חד-פעמי (ייצור גיליון Google Sheets וישלח מייל בדיקה!).
                      </div>
                      <div>
                        3. לחצו <strong>Deploy → New deployment → Web app</strong>, הגדירו{' '}
                        <strong>Execute as: Me (luzschedu@gmail.com)</strong> ו-<strong>Who has access: Anyone</strong>.
                      </div>
                      <div>
                        4. העתיקו את כתובת ה-<code className="font-mono">.../exec</code> לכאן למטה.
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        1. Open{' '}
                        <a
                          href="https://script.new"
                          target="_blank"
                          rel="noreferrer"
                          className="underline font-bold text-terracotta-600"
                        >
                          script.new
                        </a>{' '}
                        while signed into <strong>luzschedu@gmail.com</strong> (or create a new Google Sheet: Extensions → Apps Script) and paste the copied code.
                      </div>
                      <div>
                        2. Select <code className="font-mono">setupAndTestLuzAlerts</code> at top and click <strong>Run</strong> for one-time Google authorization (automatically initializes the CRM Sheet & sends a test email).
                      </div>
                      <div>
                        3. Click <strong>Deploy → New deployment → Web app</strong>, set <strong>Execute as: Me</strong> and <strong>Who has access: Anyone</strong>.
                      </div>
                      <div>
                        4. Copy the deployed <code className="font-mono">.../exec</code> Web App URL below.
                      </div>
                    </>
                  )}
                </div>
              )}

              <input
                type="url"
                dir="ltr"
                value={draftConfig.webhookUrl}
                onChange={(e) => {
                  const nextUrl = e.target.value;
                  const nextIsGas = isGoogleAppsScriptUrl(nextUrl);
                  setDraftConfig((prev) => ({
                    ...prev,
                    webhookUrl: nextUrl,
                    // Avoid duplicate FormSubmit email when Apps Script already emails via Gmail
                    enableEmail: nextIsGas ? false : prev.enableEmail,
                  }));
                }}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-mono"
              />

              {isAppsScriptConnected && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-canopy-800 bg-canopy-100/70 px-2.5 py-1.5 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5 text-canopy-700 shrink-0" />
                  <span>
                    {isHe
                      ? 'זוהה Google Apps Script — נשלח ישירות ללא שגיאות CORS, שומר ל-Google Sheets ושולח מייל מ-Gmail שלך!'
                      : 'Google Apps Script detected — zero-CORS dispatch to Sheets + Gmail active!'}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-sand-200 text-[11px]">
                <span className="text-canopy-700 font-medium">
                  {isHe ? 'מסמך ה-Log של האתר (פניות ולידים לספקים):' : 'Site Log Google Sheet (Referrals & CRM):'}
                </span>
                <a
                  href="https://docs.google.com/spreadsheets/d/1Wy_m63Rrsux7XIpn_gpVPQufGWvbYKOu0YAPZzuLW6k/edit"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-terracotta-600 hover:text-terracotta-700 underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{isHe ? 'פתיחת גיליון ה-Log של האתר' : 'Open Site Log Sheet'}</span>
                </a>
              </div>
            </div>

            {/* 2. Fallback Direct Email Channel (FormSubmit / Web3Forms) */}
            <div className="p-4 rounded-xl bg-white border border-sand-300 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-canopy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.enableEmail}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, enableEmail: e.target.checked }))
                    }
                    className="rounded border-sand-300 text-terracotta-500 focus:ring-terracotta-500"
                  />
                  <Mail className="w-4 h-4 text-terracotta-500" />
                  <span>
                    {isHe
                      ? 'גיבוי אימייל ישיר מהדפדפן (FormSubmit / Web3Forms — ללא Apps Script)'
                      : 'Direct Browser Email Fallback (FormSubmit / Web3Forms)'}
                  </span>
                </label>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sand-100 text-canopy-700">
                  {isAppsScriptConnected
                    ? isHe
                      ? 'כבוי אוטומטית (Apps Script שולח Gmail)'
                      : 'Handled by Apps Script'
                    : isHe
                    ? 'פעיל כגיבוי מיידי'
                    : 'Active Fallback'}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-canopy-600 mb-1">
                    {isHe ? 'כתובת אימייל לקבלת הלידים:' : 'Admin Alert Email:'}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={draftConfig.adminEmail}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, adminEmail: e.target.value }))
                    }
                    placeholder="luzschedu@gmail.com"
                    className="w-full rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-canopy-600 mb-1">
                    {isHe
                      ? 'מפתח Web3Forms (אופציונלי):'
                      : 'Web3Forms Key (Optional):'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draftConfig.web3formsAccessKey || ''}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        web3formsAccessKey: e.target.value,
                      }))
                    }
                    placeholder="Optional UUID key..."
                    className="w-full rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* 3. Telegram Bot Channel */}
            <div className="p-4 rounded-xl bg-white border border-sand-300 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-canopy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.enableTelegram}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, enableTelegram: e.target.checked }))
                    }
                    className="rounded border-sand-300 text-terracotta-500 focus:ring-terracotta-500"
                  />
                  <Send className="w-4 h-4 text-lagoon-600" />
                  <span>
                    {isHe
                      ? 'התראה מיידית בבוט טלגרם (Telegram Bot Push)'
                      : 'Instant Telegram Bot Push'}
                  </span>
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-canopy-600 mb-1">
                    Telegram Bot Token (@BotFather):
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={draftConfig.telegramBotToken}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, telegramBotToken: e.target.value }))
                    }
                    placeholder="123456789:ABCdefGHIjklMNO..."
                    className="w-full rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-canopy-600 mb-1">
                    {isHe
                      ? 'Telegram Chat ID (שלך או של קבוצת אדמינים):'
                      : 'Telegram Chat ID (Personal or Admin Group):'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draftConfig.telegramChatId}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, telegramChatId: e.target.value }))
                    }
                    placeholder="e.g. 987654321 or -100123456789"
                    className="w-full rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Sandbox Alert Toggle */}
            <label className="inline-flex items-center gap-2 text-xs text-canopy-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draftConfig.sendRealAlertsInTestEnv}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    sendRealAlertsInTestEnv: e.target.checked,
                  }))
                }
                className="rounded border-sand-300 text-canopy-800"
              />
              <span>
                {isHe
                  ? 'שלח התראות אמיתיות גם בעת גלישה בסביבת TEST (כבוי כברירת מחדל כדי למנוע התראות דמו)'
                  : 'Also dispatch real alerts while browsing TEST sandbox'}
              </span>
            </label>
          </div>

          {/* Save + Test Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-canopy-800 text-sand-50 text-xs font-semibold hover:bg-canopy-700 transition-colors"
            >
              {savedConfigNotice ? (
                <>
                  <Check className="w-4 h-4 text-ochre-400" />
                  {isHe ? 'ההגדרות נשמרו!' : 'Settings Saved!'}
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 text-ochre-400" />
                  {isHe ? 'שמירת הגדרות ערוצים' : 'Save Alert Channels'}
                </>
              )}
            </button>

            <button
              type="button"
              disabled={testingAlerts}
              onClick={handleSendTestAlert}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta-500 text-white text-xs font-semibold hover:bg-terracotta-600 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              {testingAlerts
                ? isHe
                  ? 'שולח התראת בדיקה...'
                  : 'Sending Test Alert...'
                : isHe
                ? 'שלח התראת בדיקה עכשיו (Test Alert)'
                : 'Send Test Alert Now'}
            </button>
          </div>

          {/* Test Dispatch Results */}
          {testResults && (
            <div className="p-3.5 rounded-xl bg-white border border-sand-300 space-y-2">
              <div className="text-xs font-bold text-canopy-900">
                {isHe ? 'תוצאות בדיקת שליחה לערוצים:' : 'Channel Test Results:'}
              </div>
              {testResults.length === 0 ? (
                <div className="text-xs text-ochre-600">
                  {isHe
                    ? 'לא הוגדר אף ערוץ פעיל עם כתובת/טוקן. הזן כתובת אימייל, Webhook או טלגרם ונסה שוב.'
                    : 'No active channel configured with a destination address/token.'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {testResults.map((r, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-2 text-xs px-3 py-2 rounded-lg ${
                        r.ok
                          ? 'bg-canopy-100/70 text-canopy-900'
                          : 'bg-terracotta-50 text-terracotta-600'
                      }`}
                    >
                      {r.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-canopy-700 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-bold">{r.channel}:</span> {r.detail}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>

        {/* Live Provider Referrals & Attribution Log (#WADO-XXXX) */}
        <div className="lg:col-span-5 bg-sand-50 rounded-2xl border border-sand-300 p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold text-canopy-900 flex items-center gap-2">
                <Hash className="w-5 h-5 text-terracotta-500" />
                {isHe
                  ? 'יומן הפניות ולידים לספקים (#WADO)'
                  : 'Live Provider Referrals Log (#WADO)'}
              </h3>
              <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-sand-200 text-canopy-800 tabular-nums">
                {referrals.length}
              </span>
            </div>

            <p className="text-xs text-canopy-600 leading-relaxed">
              {isHe
                ? 'כל פנייה לספק מתועדת כאן בזמן אמת יחד עם קוד השיוך החד-ערכי שהוצמד להודעת הוואטסאפ או לקישור ה-UTM של הספק.'
                : 'Every user click or booking to a provider is logged here with the exact #WADO referral code sent to the provider.'}
            </p>

            {referrals.length === 0 ? (
              <div className="p-6 bg-white rounded-xl border border-sand-300 text-xs text-canopy-600 text-center space-y-1.5">
                <div className="font-semibold text-canopy-800">
                  {isHe
                    ? 'טרם נרשמו פניות לספקים בסביבה זו.'
                    : 'No provider referrals recorded in this environment yet.'}
                </div>
                <div>
                  {isHe
                    ? 'נסה ללחוץ על כפתור וואטסאפ או לקבוע תור אצל אחד מבעלי העסקים כדי לראות את השיוך והליד מופיעים מיד.'
                    : 'Click any provider WhatsApp or book a slot to see live attribution in action.'}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-sand-200 bg-white rounded-xl border border-sand-300 overflow-hidden max-h-[470px] overflow-y-auto">
                {referrals.map((ref) => (
                  <div key={ref.id} className="p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-canopy-900 text-ochre-400 font-mono text-[11px] font-bold tabular-nums">
                        #{ref.referralCode}
                      </span>
                      <span className="text-[11px] text-canopy-500 tabular-nums">
                        {new Date(ref.createdAt).toLocaleString(isHe ? 'he-IL' : 'en-GB', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>

                    <div className="font-bold text-canopy-900">
                      {isHe ? ref.providerNameHe : ref.providerNameEn}{' '}
                      <span className="font-normal text-canopy-600">
                        ({ref.ownerOrHostName} | {ref.area})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-full bg-terracotta-50 text-terracotta-600 font-semibold">
                        {getActionTypeLabel(ref.actionType, lang)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-sand-100 text-canopy-700 font-medium">
                        {ref.providerContactLang === 'en'
                          ? isHe
                            ? 'שיוך לספק: English'
                            : 'Provider Msg: EN'
                          : isHe
                          ? 'שיוך לספק: עברית'
                          : 'Provider Msg: HE'}
                      </span>
                    </div>

                    {(ref.customerName || ref.serviceOrDateSummary) && (
                      <div className="text-[11px] text-canopy-700 tabular-nums">
                        {ref.customerName && (
                          <span className="font-semibold">
                            {ref.customerName}
                            {ref.customerPhone ? ` (${ref.customerPhone})` : ''}
                          </span>
                        )}
                        {ref.customerName && ref.serviceOrDateSummary ? ' | ' : ''}
                        {ref.serviceOrDateSummary && <span>{ref.serviceOrDateSummary}</span>}
                      </div>
                    )}

                    <div className="text-[10px] text-canopy-500 flex items-center gap-1.5 pt-0.5">
                      <span>{isHe ? 'התראות שנשלחו:' : 'Dispatched:'}</span>
                      {ref.channelsDispatched.length > 0 ? (
                        ref.channelsDispatched.map((ch) => (
                          <span
                            key={ch}
                            className="px-1.5 py-0.5 rounded bg-canopy-100 text-canopy-800 font-mono"
                          >
                            {ch}
                          </span>
                        ))
                      ) : (
                        <span>
                          {isHe ? 'תיעוד ביומן בלבד (מצב TEST)' : 'Logged locally (TEST mode)'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          CLICK ANALYTICS & PROVIDER EXPOSURE HUB
          ===================================================================== */}
      <div className="bg-white rounded-2xl border border-sand-300 p-6 space-y-6 shadow-sm">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-sand-200 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-terracotta-500" />
              <h3 className="font-display text-xl font-bold text-canopy-900">
                {isHe
                  ? 'אנליטיקת קליקים, עניין ודוחות חשיפה לספקים'
                  : 'Click Analytics, Interest & Provider Exposure Reports'}
              </h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-ochre-100 text-ochre-800 border border-ochre-300 tabular-nums">
                <MousePointerClick className="w-3 h-3 text-ochre-600" />
                {totalAnalyticsClicks} {isHe ? 'אינטראקציות' : 'Interactions'}
              </span>
            </div>
            <p className="text-xs text-canopy-600">
              {isHe
                ? 'מעקב אחר התעניינות משתמשים באירועים, סדנאות וספקי שירות, ויצירת דוחות חשיפה בלחיצה אחת לשליחה בוואטסאפ לכל ספק.'
                : 'Track interest across events and services, and generate 1-click WhatsApp exposure reports for providers.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onClearAnalytics && totalAnalyticsClicks > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      isHe
                        ? 'האם לאפס את כל נתוני האנליטיקה בסביבה זו?'
                        : 'Reset all stored click analytics in this environment?'
                    )
                  ) {
                    onClearAnalytics();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sand-300 text-xs font-semibold text-canopy-700 hover:text-terracotta-600 hover:border-terracotta-300 transition-colors"
                title={isHe ? 'איפוס אנליטיקה' : 'Reset Analytics'}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isHe ? 'איפוס נתונים' : 'Reset Data'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-xl bg-sand-50 border border-sand-300 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-canopy-700">
              <span>{isHe ? 'סה"כ מעורבות וקליקים' : 'Total Interactions'}</span>
              <MousePointerClick className="w-4 h-4 text-terracotta-500" />
            </div>
            <div className="font-display text-2xl font-bold text-canopy-900 tabular-nums">
              {totalAnalyticsClicks}
            </div>
            <div className="text-[11px] text-canopy-500">
              {isHe ? 'קליקים, פתיחות ושריונים' : 'Clicks, opens & bookings'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
              <span>{isHe ? 'פניות ישירות לוואטסאפ' : 'Direct WhatsApp Leads'}</span>
              <MessageSquare className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="font-display text-2xl font-bold text-emerald-900 tabular-nums">
              {totalDirectWhatsAppClicks}
            </div>
            <div className="text-[11px] text-emerald-700">
              {isHe ? 'פניות ישירות לספקים ולמארחים' : 'Direct host & business leads'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-sand-50 border border-sand-300 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-canopy-700">
              <span>{isHe ? 'פתיחת כרטיסים ופרטים' : 'Card & Detail Opens'}</span>
              <Eye className="w-4 h-4 text-ochre-600" />
            </div>
            <div className="font-display text-2xl font-bold text-canopy-900 tabular-nums">
              {totalCardOpens}
            </div>
            <div className="text-[11px] text-canopy-500">
              {isHe ? 'חשיפות מעמיקות לפרטי הפעילות' : 'Detailed listing impressions'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-sand-50 border border-sand-300 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-canopy-700">
              <span>{isHe ? 'יחס המרה קהילתי' : 'Platform CTR'}</span>
              <TrendingUp className="w-4 h-4 text-canopy-700" />
            </div>
            <div className="font-display text-2xl font-bold text-canopy-900 tabular-nums">
              {platformCtr}%
            </div>
            <div className="text-[11px] text-canopy-500">
              {isHe ? 'פניות לוואטסאפ מתוך פתיחות' : 'WhatsApp clicks per open'}
            </div>
          </div>
        </div>

        {/* Subtabs Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 pb-3">
          <div className="inline-flex rounded-xl bg-sand-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setAnalyticsSubTab('providers')}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-colors ${
                analyticsSubTab === 'providers'
                  ? 'bg-canopy-900 text-sand-50 shadow-sm'
                  : 'text-canopy-700 hover:text-canopy-900'
              }`}
            >
              {isHe
                ? `דוחות חשיפה לספקים ולעסקים (${filteredProviderStats.length})`
                : `Provider Exposure Reports (${filteredProviderStats.length})`}
            </button>
            <button
              type="button"
              onClick={() => setAnalyticsSubTab('events')}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-colors ${
                analyticsSubTab === 'events'
                  ? 'bg-canopy-900 text-sand-50 shadow-sm'
                  : 'text-canopy-700 hover:text-canopy-900'
              }`}
            >
              {isHe
                ? `עניין באירועים וסדנאות (${filteredEventStats.length})`
                : `Events & Workshops Interest (${filteredEventStats.length})`}
            </button>
            <button
              type="button"
              onClick={() => setAnalyticsSubTab('stream')}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-colors ${
                analyticsSubTab === 'stream'
                  ? 'bg-canopy-900 text-sand-50 shadow-sm'
                  : 'text-canopy-700 hover:text-canopy-900'
              }`}
            >
              {isHe
                ? `זרם קליקים אחרונים (${analytics.length})`
                : `Live Activity Feed (${analytics.length})`}
            </button>
            <button
              type="button"
              onClick={() => setAnalyticsSubTab('host_activity')}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-colors ${
                analyticsSubTab === 'host_activity'
                  ? 'bg-canopy-900 text-sand-50 shadow-sm'
                  : 'text-canopy-700 hover:text-canopy-900'
              }`}
            >
              {isHe
                ? `פעילות ספקים ושיוך מיילים (${providerActivityEvents.length})`
                : `Host Activity & Owner Emails (${providerActivityEvents.length})`}
            </button>
          </div>
        </div>

        {/* SUBTAB 1: PROVIDERS & BUSINESSES EXPOSURE */}
        {analyticsSubTab === 'providers' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <input
                type="text"
                value={providerSearch}
                onChange={(e) => setProviderSearch(e.target.value)}
                placeholder={
                  isHe
                    ? 'חיפוש ספק לפי שם עסק, שם בעלים או טלפון...'
                    : 'Search provider by business, owner or phone...'
                }
                className="w-full sm:max-w-xs rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2 text-xs"
              />
              <span className="text-xs text-canopy-600">
                {isHe
                  ? 'לחץ על "שלח דוח בוואטסאפ" לפתיחת הודעה מנוסחת מוכנה לספק עם כל נתוני החשיפה שלו.'
                  : 'Click "Send Report on WhatsApp" to open a pre-formatted message for the provider.'}
              </span>
            </div>

            <div className="rounded-xl border border-sand-300 overflow-hidden overflow-x-auto bg-white">
              <table className="w-full text-xs text-start">
                <thead className="bg-sand-100 text-canopy-900 font-bold border-b border-sand-300">
                  <tr>
                    <th className="py-2.5 px-3.5 text-start">{isHe ? 'עסק / ספק' : 'Business / Provider'}</th>
                    <th className="py-2.5 px-3.5 text-start">{isHe ? 'אזור' : 'Area'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'פניות בוואטסאפ' : 'WhatsApp Leads'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'פתיחות כרטיס' : 'Card Opens'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'שריונים / אתר' : 'Bookings/Site'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'יחס המרה (CTR)' : 'CTR'}</th>
                    <th className="py-2.5 px-3.5 text-end">{isHe ? 'דוח חשיפה לספק' : 'Exposure Report'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {filteredProviderStats.map((stat) => {
                    const waMsg = formatProviderExposureWhatsAppMessage(stat, lang);
                    const cleanPhone = stat.phone.replace(/[^0-9]/g, '');
                    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMsg)}`;
                    const isCopied = copiedReportId === stat.providerId;

                    return (
                      <tr key={stat.providerId} className="hover:bg-sand-50/70 transition-colors">
                        <td className="py-2.5 px-3.5 font-bold text-canopy-900">
                          <div>{isHe ? stat.businessNameHe : stat.businessNameEn}</div>
                          <div className="text-[11px] font-normal text-canopy-600">
                            {stat.ownerNameHe} · <span dir="ltr">{stat.phone}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-canopy-700">{stat.area}</td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full font-bold text-xs ${
                              stat.whatsappClicks > 0
                                ? 'bg-emerald-100 text-emerald-800 font-bold'
                                : 'text-canopy-500'
                            }`}
                          >
                            {stat.whatsappClicks}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums text-canopy-800">
                          {stat.cardClicks}
                        </td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums text-canopy-800">
                          {stat.slotBookings + stat.websiteClicks}
                        </td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums font-semibold text-canopy-900">
                          {stat.ctr}%
                        </td>
                        <td className="py-2.5 px-3.5 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors shadow-xs"
                              title={isHe ? 'שליחת דוח בוואטסאפ ישירות לספק' : 'Send exposure report on WhatsApp'}
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>{isHe ? 'שלח בוואטסאפ' : 'WhatsApp'}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyProviderReport(stat)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sand-300 hover:bg-sand-100 text-canopy-800 font-semibold text-[11px] transition-colors"
                              title={isHe ? 'העתקת דוח החשיפה ללוח' : 'Copy report text'}
                            >
                              {isCopied ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{isCopied ? (isHe ? 'הועתק!' : 'Copied!') : isHe ? 'העתק' : 'Copy'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUBTAB 2: EVENTS & WORKSHOPS EXPOSURE */}
        {analyticsSubTab === 'events' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <input
                type="text"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder={
                  isHe
                    ? 'חיפוש אירוע, סדנה, מארח או טלפון...'
                    : 'Search event, host or phone...'
                }
                className="w-full sm:max-w-xs rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2 text-xs"
              />
              <span className="text-xs text-canopy-600">
                {isHe
                  ? 'מעקב עניין, פניות ישירות, הצטרפויות לקבוצה ושמירות ביומן עבור כל אירוע.'
                  : 'Track interest, direct WhatsApp, group joins and calendar saves per event.'}
              </span>
            </div>

            <div className="rounded-xl border border-sand-300 overflow-hidden overflow-x-auto bg-white">
              <table className="w-full text-xs text-start">
                <thead className="bg-sand-100 text-canopy-900 font-bold border-b border-sand-300">
                  <tr>
                    <th className="py-2.5 px-3.5 text-start">{isHe ? 'אירוע / פעילות' : 'Event / Listing'}</th>
                    <th className="py-2.5 px-3.5 text-start">{isHe ? 'מארח/ת' : 'Host & Phone'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'פתיחות כרטיס' : 'Opens'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'וואטסאפ ישיר' : 'Direct WA'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'קבוצת וואטסאפ' : 'Group Join'}</th>
                    <th className="py-2.5 px-3.5 text-center">{isHe ? 'יומן / הרשמות' : 'Cal / RSVPs'}</th>
                    <th className="py-2.5 px-3.5 text-end">{isHe ? 'דוח חשיפה למארח' : 'Host Report'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {filteredEventStats.map((stat) => {
                    const hasValidPhone = hasValidPublisherPhone({
                      id: stat.eventId,
                      hostPhone: stat.hostPhone,
                      whatsappGroupUrl: '',
                    } as LuzEntity);
                    const waMsg = formatEventExposureWhatsAppMessage(stat, lang);
                    const cleanPhone = stat.hostPhone.replace(/[^0-9]/g, '');
                    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMsg)}`;
                    const isCopied = copiedReportId === stat.eventId;

                    return (
                      <tr key={stat.eventId} className="hover:bg-sand-50/70 transition-colors">
                        <td className="py-2.5 px-3.5 font-bold text-canopy-900">
                          <div>{isHe ? stat.titleHe : stat.titleEn}</div>
                          <div className="text-[11px] font-normal text-canopy-600">
                            {stat.type} · {stat.area}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-canopy-700">
                          <div>{stat.hostName}</div>
                          <div className="text-[11px] font-mono" dir="ltr">
                            {hasValidPhone ? (
                              <span className="text-emerald-700 font-medium">{stat.hostPhone}</span>
                            ) : (
                              <span className="text-ochre-700 font-medium">
                                {isHe ? 'ללא טלפון ישיר (קבוצה בלבד)' : 'No direct phone'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums text-canopy-800">
                          {stat.modalOpens}
                        </td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full font-bold text-xs ${
                              stat.whatsappDirectClicks > 0
                                ? 'bg-emerald-100 text-emerald-800 font-bold'
                                : 'text-canopy-500'
                            }`}
                          >
                            {stat.whatsappDirectClicks}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums text-canopy-800">
                          {stat.whatsappGroupClicks}
                        </td>
                        <td className="py-2.5 px-3.5 text-center tabular-nums text-canopy-800">
                          {stat.calendarClicks + stat.rsvps}
                        </td>
                        <td className="py-2.5 px-3.5 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            {hasValidPhone ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors shadow-xs"
                                title={isHe ? 'שליחת דוח בוואטסאפ למארח' : 'Send event report on WhatsApp'}
                              >
                                <MessageSquare className="w-3 h-3" />
                                <span>{isHe ? 'שלח בוואטסאפ' : 'WhatsApp'}</span>
                              </a>
                            ) : (
                              <span
                                className="text-[11px] text-canopy-500 italic px-1.5"
                                title={isHe ? 'אין מספר ישיר של המפרסם' : 'No publisher phone'}
                              >
                                {isHe ? 'קבוצה בלבד' : 'Group Only'}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopyEventReport(stat)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sand-300 hover:bg-sand-100 text-canopy-800 font-semibold text-[11px] transition-colors"
                              title={isHe ? 'העתקת דוח האירוע' : 'Copy event report'}
                            >
                              {isCopied ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{isCopied ? (isHe ? 'הועתק!' : 'Copied!') : isHe ? 'העתק' : 'Copy'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUBTAB 3: LIVE ACTIVITY STREAM */}
        {analyticsSubTab === 'stream' && (
          <div className="space-y-3">
            <div className="text-xs text-canopy-600">
              {isHe
                ? 'פיד כרונולוגי של הפעולות האחרונות שבוצעו במערכת (קליקים, פניות, פתיחות כרטיסים ושריונים):'
                : 'Live chronological feed of recent user interactions:'}
            </div>

            {analytics.length === 0 ? (
              <div className="p-8 text-center bg-sand-50 rounded-xl border border-sand-300 text-xs text-canopy-600">
                {isHe
                  ? 'טרם נרשמו פעולות קליקים בסביבה זו. גלוש בלוח, פתח כרטיסים או לחץ על וואטסאפ כדי לצפות באינטראקציות חיות.'
                  : 'No interaction events logged yet. Explore listings or click WhatsApp to see live stream.'}
              </div>
            ) : (
              <div className="divide-y divide-sand-200 rounded-xl border border-sand-300 overflow-hidden bg-white max-h-80 overflow-y-auto">
                {analytics.slice(0, 30).map((ev) => (
                  <div key={ev.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          ev.eventType.includes('whatsapp')
                            ? 'bg-emerald-100 text-emerald-800'
                            : ev.eventType.includes('booking')
                            ? 'bg-terracotta-100 text-terracotta-800'
                            : 'bg-sand-100 text-canopy-800'
                        }`}
                      >
                        {ev.eventType}
                      </span>
                      <div className="truncate">
                        <span className="font-bold text-canopy-900">
                          {isHe ? ev.targetTitleHe || ev.targetTitleEn : ev.targetTitleEn || ev.targetTitleHe}
                        </span>
                        {ev.providerOrHostName && (
                          <span className="text-canopy-600 text-[11px]">
                            {' '}
                            ({ev.providerOrHostName}
                            {ev.area ? ` · ${ev.area}` : ''})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-end text-[11px] text-canopy-500 tabular-nums shrink-0">
                      {new Date(ev.timestamp).toLocaleTimeString(isHe ? 'he-IL' : 'en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 4: HOST & PROVIDER ACTIVITY + OWNER EMAIL ASSIGNMENT & ONBOARDING */}
        {analyticsSubTab === 'host_activity' && (
          <div className="space-y-6">
            {/* Provider Activity KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200">
                <div className="text-[11px] font-semibold text-teal-800">
                  {isHe ? 'שותפים מאומתים (Onboarded)' : 'Onboarded Partners'}
                </div>
                <div className="text-2xl font-bold text-teal-950 tabular-nums mt-0.5">
                  {businesses.filter((b) => b.onboardingStatus === 'active_partner').length}
                  <span className="text-xs font-normal text-teal-700"> / {businesses.length}</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-semibold text-emerald-700">
                  {isHe ? 'התחברויות ספקים' : 'Host Logins'}
                </div>
                <div className="text-2xl font-bold text-emerald-950 tabular-nums mt-0.5">
                  {providerActivityEvents.filter((e) => e.eventType === 'provider_login_success').length}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                <div className="text-[11px] font-semibold text-red-700">
                  {isHe ? 'ניסיונות כניסה שנכשלו' : 'Failed Logins'}
                </div>
                <div className="text-2xl font-bold text-red-950 tabular-nums mt-0.5">
                  {providerActivityEvents.filter((e) => e.eventType === 'provider_login_failed').length}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-semibold text-amber-800">
                  {isHe ? 'יצירה / עריכת אירועים' : 'Event Creates & Edits'}
                </div>
                <div className="text-2xl font-bold text-amber-950 tabular-nums mt-0.5">
                  {
                    providerActivityEvents.filter(
                      (e) =>
                        e.eventType === 'provider_event_create' ||
                        e.eventType === 'provider_event_edit' ||
                        e.eventType === 'provider_event_delete'
                    ).length
                  }
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200">
                <div className="text-[11px] font-semibold text-sky-800">
                  {isHe ? 'עדכוני זמינות וסטטוס' : 'Availability & Status Updates'}
                </div>
                <div className="text-2xl font-bold text-sky-950 tabular-nums mt-0.5">
                  {
                    providerActivityEvents.filter(
                      (e) =>
                        e.eventType === 'provider_availability_update' ||
                        e.eventType === 'provider_owner_email_assigned' ||
                        e.eventType === 'provider_onboarding_status_change'
                    ).length
                  }
                </div>
              </div>
            </div>

            {/* Business Owner Google Email Assignment & Onboarding Status Control */}
            {onUpdateBusiness && (
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-canopy-900">
                      {isHe
                        ? 'ניהול Onboarding, סטטוס שותף ושיוך מייל Google לכל עסק'
                        : 'Provider Onboarding Status & Authorized Google Owner Email'}
                    </h4>
                    <p className="text-xs text-canopy-600">
                      {isHe
                        ? 'ספק בסטטוס Pre-Onboarded לא יקבל הודעות אוטומטיות מהבוט. ברגע שהספק מאשר או מתחבר לראשונה עם המייל שלו — הסטטוס הופך ל-Active Partner.'
                        : 'Pre-Onboarded businesses never receive unsolicited bot messages. Once a business confirms or logs in with their linked Google email, they become an Active Partner.'}
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-sand-200 border border-sand-200 rounded-xl bg-white">
                  {businesses.map((biz) => {
                    const draftVal =
                      ownerEmailDrafts[biz.id] !== undefined
                        ? ownerEmailDrafts[biz.id]
                        : biz.ownerEmail || '';
                    const status = biz.onboardingStatus || 'pre_onboarded';
                    const latestBizEvent = providerActivityEvents.find(
                      (e) =>
                        e.targetId === biz.id &&
                        (e.eventType === 'provider_login_success' ||
                          e.eventType === 'provider_event_create' ||
                          e.eventType === 'provider_event_edit' ||
                          e.eventType === 'provider_availability_update')
                    );
                    const lastActiveIso = latestBizEvent?.timestamp || biz.lastProviderLoginAt;

                    const buildOnboardingInviteText = () => {
                      const profileUrl = `https://www.wado.world/?tab=businesses&biz=${biz.id}`;
                      const studioUrl = `https://www.wado.world/?add_for_biz=${biz.id}`;
                      return [
                        `🌴 *Welcome to WADO (${biz.area}, South Goa) — Partner Onboarding Guide* ✨`,
                        ``,
                        `Hi ${biz.ownerNameEn || biz.businessNameEn}!`,
                        `We're excited to welcome *${biz.businessNameEn}* to *WADO* (https://www.wado.world) — the community & wellness discovery platform for South Goa.`,
                        ``,
                        `We have already set up your live digital profile, weekly schedule, and booking calendar for you:`,
                        `👉 *Your Live Profile:* ${profileUrl}`,
                        ``,
                        `🔐 *How to Claim & Manage Your Profile (1-Minute Onboarding):*`,
                        `1️⃣ Share your Google email (Gmail) with us so we link it as the verified *Business Owner* of your page.`,
                        `2️⃣ Open your profile or go directly to your *Host Studio*:`,
                        `${studioUrl}`,
                        `3️⃣ Click *"Sign in with Google (Business Owner)"* using your linked Gmail.`,
                        ``,
                        `✅ *What You Can Do Anytime in Your Host Studio:*`,
                        `• Edit your existing classes, workshops, prices, and descriptions`,
                        `• Add new upcoming events or special sessions`,
                        `• Customize your booking calendar availability & time slots`,
                        `• Receive direct WhatsApp booking notifications tagged with *#WADO-XXXX*`,
                        ``,
                        `If you ever want to pause your calendar or update anything, you have 100% control in one click — or just message our operations team anytime! 🙏`,
                      ].join('\n');
                    };

                    return (
                      <div
                        key={biz.id}
                        className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-canopy-900 truncate">
                              {isHe ? biz.businessNameHe : biz.businessNameEn}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                status === 'active_partner'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : status === 'paused'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'bg-amber-100 text-amber-800 border border-amber-300'
                              }`}
                            >
                              {status === 'active_partner'
                                ? isHe
                                  ? '🟢 שותף פעיל (Onboarded)'
                                  : '🟢 Active Partner'
                                : status === 'paused'
                                ? isHe
                                  ? '⏸️ מושהה (Paused)'
                                  : '⏸️ Paused'
                                : isHe
                                ? '🟡 טרם אומת (Pre-Onboarded)'
                                : '🟡 Pre-Onboarded (Demo)'}
                            </span>
                          </div>
                          <div className="text-[11px] text-canopy-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>
                              {biz.ownerNameEn} · {biz.area}
                            </span>
                            <span>·</span>
                            <span className="font-mono text-canopy-500">{biz.id}</span>
                            <span>·</span>
                            {lastActiveIso ? (
                              <span className="text-emerald-700 font-semibold">
                                {isHe ? 'פעילות אחרונה:' : 'Last host activity:'}{' '}
                                {new Date(lastActiveIso).toLocaleString(isHe ? 'he-IL' : 'en-GB', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            ) : (
                              <span className="text-canopy-500 italic">
                                {isHe ? 'טרם התחבר/ה' : 'No host login yet'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {biz.landingPageRequested &&
                            !biz.setupFeePaid &&
                            !biz.isFoundingPartner && (
                              <span className="px-2 py-1 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                                {isHe ? '🔔 ביקש דף נחיתה (₹1,000)' : '🔔 Page Requested'}
                              </span>
                            )}
                          <label
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-sand-300 bg-white text-xs font-semibold text-canopy-900 cursor-pointer"
                            title={isHe ? 'דף נחיתה פעיל (₹1,000 שולם / אושר)' : 'Dedicated Landing Page Enabled'}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(biz.setupFeePaid || biz.isFoundingPartner)}
                              onChange={(e) => {
                                onUpdateBusiness({
                                  ...biz,
                                  setupFeePaid: e.target.checked,
                                });
                              }}
                              className="w-3.5 h-3.5 rounded text-accent"
                            />
                            <span>{isHe ? 'דף נחיתה' : 'Landing Page'}</span>
                          </label>

                          <select
                            value={biz.planTier || 'free'}
                            onChange={(e) => {
                              const nextPlan = e.target.value as 'free' | 'pro' | 'venue';
                              onUpdateBusiness({
                                ...biz,
                                planTier: nextPlan,
                              });
                            }}
                            title={isHe ? 'חבילת תמחור' : 'Billing Plan Tier'}
                            className="px-2.5 py-1.5 rounded-lg border border-sand-300 bg-white text-xs font-bold text-canopy-900 focus:outline-none focus:border-accent"
                          >
                            <option value="free">
                              {isHe ? '🆓 Free (5 אירועים)' : '🆓 Free (5/mo)'}
                            </option>
                            <option value="pro">
                              {isHe ? '⚡ Pro (₹999 · 20/ח׳)' : '⚡ Pro (₹999 · 20/mo)'}
                            </option>
                            <option value="venue">
                              {isHe ? '👑 Venue (₹2,499 · ללא הגבלה)' : '👑 Venue (₹2,499 · Unlim)'}
                            </option>
                          </select>

                          <select
                            value={status}
                            onChange={(e) => {
                              const nextStatus = e.target.value as
                                | 'pre_onboarded'
                                | 'active_partner'
                                | 'paused';
                              onUpdateBusiness({
                                ...biz,
                                onboardingStatus: nextStatus,
                                onboardedAt:
                                  nextStatus === 'active_partner'
                                    ? biz.onboardedAt || new Date().toISOString()
                                    : biz.onboardedAt,
                              });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-sand-300 bg-sand-50 text-xs font-semibold text-canopy-900 focus:outline-none focus:border-accent"
                          >
                            <option value="pre_onboarded">
                              {isHe ? '🟡 Pre-Onboarded (דמו)' : '🟡 Pre-Onboarded (Demo)'}
                            </option>
                            <option value="active_partner">
                              {isHe ? '🟢 Active Partner (פעיל)' : '🟢 Active Partner (Onboarded)'}
                            </option>
                            <option value="paused">
                              {isHe ? '⏸️ Paused (מושהה)' : '⏸️ Paused / Inactive'}
                            </option>
                          </select>

                          <input
                            type="email"
                            value={draftVal}
                            onChange={(e) =>
                              setOwnerEmailDrafts((prev) => ({ ...prev, [biz.id]: e.target.value }))
                            }
                            placeholder="owner@gmail.com"
                            className="px-3 py-1.5 rounded-lg border border-sand-300 bg-sand-50 text-xs font-mono w-48 sm:w-52 focus:outline-none focus:border-accent"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateBusiness({
                                ...biz,
                                ownerEmail: draftVal.trim().toLowerCase() || undefined,
                              });
                              setSavedOwnerBizId(biz.id);
                              setTimeout(() => setSavedOwnerBizId(null), 2500);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-canopy-900 text-sand-50 text-xs font-bold hover:bg-canopy-800 transition-colors"
                          >
                            {savedOwnerBizId === biz.id
                              ? isHe
                                ? 'נשמר ✓'
                                : 'Saved ✓'
                              : isHe
                              ? 'שמירה'
                              : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(buildOnboardingInviteText());
                              setCopiedOnboardingBizId(biz.id);
                              setTimeout(() => setCopiedOnboardingBizId(null), 2500);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-sand-300 bg-sand-50 hover:bg-sand-100 text-canopy-800 text-xs font-semibold transition-colors inline-flex items-center gap-1"
                            title={
                              isHe
                                ? 'העתקת הודעת Onboarding באנגלית לשליחה לבעל העסק'
                                : 'Copy English Onboarding Invite for this business'
                            }
                          >
                            {copiedOnboardingBizId === biz.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{isHe ? 'הועתק!' : 'Copied!'}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>{isHe ? 'הודעת Onboarding' : 'Onboarding Msg'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Host & Provider Activity Stream */}
            <div className="space-y-2.5">
              <h4 className="font-bold text-sm text-canopy-900">
                {isHe ? 'יומן פעילות ספקים ומארחים' : 'Host & Provider Activity Log'}
              </h4>
              {providerActivityEvents.length === 0 ? (
                <div className="p-6 text-center text-xs text-canopy-500 border border-dashed border-sand-300 rounded-xl">
                  {isHe
                    ? 'עדיין לא נרשמו פעולות של ספקים בסביבה זו.'
                    : 'No provider login or editing events recorded yet.'}
                </div>
              ) : (
                <div className="divide-y divide-sand-200 border border-sand-200 rounded-xl max-h-96 overflow-y-auto bg-white">
                  {providerActivityEvents.slice(0, 40).map((ev) => (
                    <div key={ev.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            ev.eventType === 'provider_login_success'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ev.eventType === 'provider_login_failed'
                              ? 'bg-red-100 text-red-800'
                              : ev.eventType.includes('delete')
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ev.eventType}
                        </span>
                        <div className="truncate">
                          <span className="font-bold text-canopy-900">
                            {isHe
                              ? ev.targetTitleHe || ev.targetTitleEn || ev.targetId
                              : ev.targetTitleEn || ev.targetTitleHe || ev.targetId}
                          </span>
                          {(ev.metadata?.ownerEmail ||
                            ev.metadata?.actorEmail ||
                            ev.metadata?.attemptedEmail) && (
                            <span className="text-canopy-600 text-[11px] font-mono">
                              {' '}
                              ·{' '}
                              {ev.metadata?.ownerEmail ||
                                ev.metadata?.actorEmail ||
                                ev.metadata?.attemptedEmail}
                            </span>
                          )}
                          {ev.metadata?.authMethod && (
                            <span className="text-canopy-500 text-[10px]">
                              {' '}
                              ({ev.metadata.authMethod})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-end text-[11px] text-canopy-500 tabular-nums shrink-0">
                        {new Date(ev.timestamp).toLocaleString(isHe ? 'he-IL' : 'en-GB', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Grid: Digest Generator + Provider Integrations & Bookings */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left Column: Digest Studio */}
        <div className="lg:col-span-6 bg-sand-50 rounded-2xl border border-sand-300 p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold text-canopy-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-terracotta-500" />
                {isHe ? 'מחולל Digest אוטומטי לוואטסאפ' : 'WhatsApp Digest Generator'}
              </h3>

              <div className="inline-flex rounded-xl bg-sand-200 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setDigestType('admin_system')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    digestType === 'admin_system'
                      ? 'bg-canopy-800 text-sand-50'
                      : 'text-canopy-700'
                  }`}
                >
                  {isHe ? 'Digest מנהל מערכת' : 'Admin Digest'}
                </button>
                <button
                  type="button"
                  onClick={() => setDigestType('user_weekly')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    digestType === 'user_weekly'
                      ? 'bg-canopy-800 text-sand-50'
                      : 'text-canopy-700'
                  }`}
                >
                  {isHe ? 'Digest שבועי לתושבים' : 'Resident Weekly Digest'}
                </button>
              </div>
            </div>

            <pre className="w-full rounded-xl bg-white border border-sand-300 p-4 text-xs font-sans whitespace-pre-wrap leading-relaxed text-canopy-900 max-h-[380px] overflow-y-auto">
              {digestText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3">
            <button
              type="button"
              onClick={handleCopyDigest}
              className="flex-1 py-2.5 px-4 rounded-xl bg-canopy-800 text-sand-50 text-xs font-semibold hover:bg-canopy-700 transition-colors inline-flex items-center justify-center gap-2"
            >
              {copiedDigest ? (
                <>
                  <Check className="w-4 h-4 text-ochre-400" />
                  {isHe ? 'הודעת ה-Digest הועתקה ללוח!' : 'Digest Copied!'}
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-ochre-400" />
                  {isHe ? 'העתקת Digest לשליחה בוואטסאפ' : 'Copy Digest for WhatsApp'}
                </>
              )}
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(digestText)}`}
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-4 rounded-xl bg-terracotta-500 text-white text-xs font-semibold hover:bg-terracotta-600 transition-colors inline-flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4" />
              {isHe ? 'שיתוף ישיר בוואטסאפ' : 'Share on WhatsApp'}
            </a>
          </div>
        </div>

        {/* Right Column: Provider Calendar Sync Health + Active Bookings Table */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-sand-50 rounded-2xl border border-sand-300 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-canopy-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-ochre-600" />
                {isHe
                  ? 'סטטוס סנכרון יומנים (משאבים ושירותים שעתיים)'
                  : 'Hourly Provider Calendar Integrations'}
              </h3>
              <span className="text-xs text-canopy-600 tabular-nums">
                {hourlyServices.length} {isHe ? 'ספקים/משאבים' : 'providers'}
              </span>
            </div>

            {hourlyServices.length === 0 ? (
              <div className="p-5 bg-white rounded-xl border border-sand-300 text-xs text-canopy-600 text-center">
                {isHe
                  ? 'אין משאבים שעתיים רשומים בסביבה זו כרגע.'
                  : 'No hourly resources registered in this environment yet.'}
              </div>
            ) : (
              <div className="divide-y divide-sand-200 bg-white rounded-xl border border-sand-300 overflow-hidden">
                {hourlyServices.map((srv) => {
                  const isConnected = srv.calendarSyncStatus === 'connected';
                  return (
                    <div
                      key={srv.id}
                      className="p-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-canopy-900 truncate">
                          {isHe ? srv.titleHe : srv.titleEn}
                        </div>
                        <div className="text-canopy-600 tabular-nums">
                          {isHe ? srv.hostName : srv.hostNameEn || srv.hostName} • {srv.area} ({srv.timeSlots?.length || 0}{' '}
                          {isHe ? 'משבצות' : 'slots'})
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold ${
                            isConnected
                              ? 'bg-canopy-100 text-canopy-800'
                              : 'bg-ochre-100 text-ochre-600'
                          }`}
                        >
                          {isConnected ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {isConnected
                            ? isHe
                              ? 'יומן מסונכרן (GCal)'
                              : 'Synced (GCal)'
                            : isHe
                            ? 'ניהול ידני'
                            : 'Manual Slots'}
                        </span>

                        <button
                          type="button"
                          onClick={() => onToggleProviderSync(srv.id)}
                          title={isHe ? 'החלף סטטוס סנכרון' : 'Toggle Sync Status'}
                          className="p-1.5 rounded-lg border border-sand-300 hover:bg-sand-100 text-canopy-700"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent RSVPs & Bookings Log */}
          <div className="bg-sand-50 rounded-2xl border border-sand-300 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-canopy-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-terracotta-500" />
                {isHe
                  ? 'יומן הרשמות, תורים לעסקים ושריוני בתים'
                  : 'Recent RSVPs, Business Appointments & Stays'}
              </h3>
              <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-sand-200 text-canopy-800 tabular-nums">
                {bookings.length}
              </span>
            </div>

            {bookings.length === 0 ? (
              <div className="p-5 bg-white rounded-xl border border-sand-300 text-xs text-canopy-600 text-center">
                {isHe
                  ? 'טרם בוצעו הזמנות או הרשמות בסביבה זו.'
                  : 'No bookings or RSVPs recorded in this environment yet.'}
              </div>
            ) : (
              <div className="divide-y divide-sand-200 bg-white rounded-xl border border-sand-300 overflow-hidden max-h-64 overflow-y-auto">
                {bookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-canopy-900 truncate flex items-center gap-1.5">
                        {bk.referralCode && (
                          <span className="px-1.5 py-0.5 rounded bg-sand-200 text-canopy-800 font-mono text-[10px] tabular-nums shrink-0">
                            #{bk.referralCode}
                          </span>
                        )}
                        <span className="truncate">
                          {isHe ? bk.entityTitleHe : bk.entityTitleEn}
                        </span>
                      </div>
                      {bk.selectedServiceOffer && (
                        <div className="text-[11px] text-ochre-600 font-medium truncate">
                          {bk.selectedServiceOffer}
                        </div>
                      )}
                      <div className="text-canopy-600 tabular-nums">
                        {bk.customerName} ({bk.customerPhone}) •{' '}
                        <span className="inline-flex items-center gap-0.5">
                          <Users className="w-3 h-3" /> {bk.participantsCount}
                        </span>
                      </div>
                    </div>

                    <div className="text-end shrink-0 tabular-nums">
                      <div className="font-semibold text-canopy-900">
                        {bk.entityType === 'rental'
                          ? `${bk.rentalFrom} → ${bk.rentalTo}`
                          : `${bk.selectedDate} | ${bk.selectedSlot}`}
                      </div>
                      <div className="text-[11px] text-terracotta-600 font-medium">
                        {bk.reminderChannel === 'both'
                          ? isHe
                            ? 'תזכורת: וואטסאפ + יומן'
                            : 'Reminder: WA + .ics'
                          : bk.reminderChannel === 'whatsapp'
                          ? 'WhatsApp ("Ben")'
                          : 'Calendar (.ics)'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
