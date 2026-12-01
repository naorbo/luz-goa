import React, { useState, useEffect } from 'react';
import {
  Calendar,
  CalendarDays,
  Briefcase,
  Bot,
  Users,
  PlusCircle,
  ShieldCheck,
  ShieldAlert,
  FlaskConical,
  Globe,
  RotateCcw,
  Lock,
  LogOut,
  ExternalLink,
  Sparkles,
  KeyRound,
  Home,
  Store,
} from 'lucide-react';
import {
  LuzEntity,
  CommunityBusiness,
  BookingRecord,
  YouthCenterFamily,
  UserProfile,
  Language,
  AppEnvironment,
  LeadReferralEvent,
  NotificationChannelsConfig,
  ClickAnalyticsEvent,
} from './types/luz';
import {
  getStoredClickAnalytics,
  recordClickAnalyticsEvent,
  clearStoredClickAnalytics,
} from './utils/clickAnalytics';
import {
  CookieConsentBanner,
  TermsDisclaimerModal,
} from './components/LegalCompliance';
import {
  detectInitialEnvironment,
  getStorageKeys,
  updateUrlForEnvironment,
  isAdminUnlockRequestedInUrl,
} from './config/environment';
import {
  loadNotificationConfig,
  saveNotificationConfig,
} from './config/notifications';
import {
  createBookingReferralCode,
  dispatchLeadReferralAlerts,
  dispatchNewLandingPageOpsAlert,
} from './utils/referralAndAlerts';
import { syncSeoAndStructuredData } from './utils/seoAndSchema';
import {
  autoDiscoverFirebaseHostingConfig,
  subscribeToAdminAuth,
  signInAsLuzAdmin,
  signInBusinessOwnerWithGoogle,
  signOutLuzAdmin,
  AUTHORIZED_ADMIN_EMAIL,
  isSuperAdminEmail,
  isYouthCenterAdminEmail,
} from './config/firebase';
import {
  enforceRateLimit,
  sanitizeInputText,
  sanitizeAndValidatePhone,
} from './utils/securityGuard';
import {
  verifyBusinessHostPasscode,
  getAuthorizedBusinessId,
  setAuthorizedBusinessId,
} from './utils/providerAuth';
import {
  subscribeToEnvironmentFirestore,
  saveDocumentToFirestore,
  deleteDocumentFromFirestore,
} from './services/firestoreService';
import {
  PROD_ENTITIES,
  PROD_BUSINESSES,
  PROD_BOOKINGS,
  PROD_FAMILIES,
  PROD_USER_PROFILE,
} from './data/prodData';
import {
  TEST_ENTITIES,
  TEST_BUSINESSES,
  TEST_BOOKINGS,
  TEST_FAMILIES,
  TEST_USER_PROFILE,
} from './data/testData';
import { CORE_YOUTH_CENTER_EVENTS } from './data/youthCenterEvents';
import { CORE_BEIT_BINA_EVENTS, LEGACY_BEIT_BINA_EVENT_IDS } from './data/beitBinaEvents';
import { ExploreView } from './components/ExploreView';
import { BusinessesView } from './components/BusinessesView';
import { ProviderView } from './components/ProviderView';
import { BenBotView } from './components/BenBotView';
import { YouthCenterView } from './components/YouthCenterView';
import { BeitBinaView } from './components/BeitBinaView';
import { AdminView } from './components/AdminView';
import { EventsManagerView } from './components/EventsManagerView';
import { BookingModal } from './components/BookingModal';
import { PricingView } from './components/PricingView';
import { BusinessPageStudioView } from './components/BusinessPageStudioView';

type ActiveTab =
  | 'explore'
  | 'homes'
  | 'businesses'
  | 'business_studio'
  | 'pricing'
  | 'ben'
  | 'youth_center'
  | 'beit_bina'
  | 'events_admin'
  | 'provider'
  | 'admin';

interface EnvStore {
  env: AppEnvironment;
  entities: LuzEntity[];
  businesses: CommunityBusiness[];
  bookings: BookingRecord[];
  families: YouthCenterFamily[];
  referrals: LeadReferralEvent[];
  analytics: ClickAnalyticsEvent[];
  userProfile: UserProfile;
}

function readJsonOrFallback<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function stripLegacySamplePhone(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits || digits.length < 8 || digits.endsWith('524780033')) {
    return '';
  }
  return raw;
}

function mergeWithSeedById<T extends { id: string }>(saved: T[], seed: T[]): T[] {
  const seedMap = new Map(seed.map((s) => [s.id, s]));
  const activeSaved = saved.filter((item) => !LEGACY_BEIT_BINA_EVENT_IDS.has(item.id));
  const updatedSaved = activeSaved.map((item) => {
    const seedItem = seedMap.get(item.id);
    if (!seedItem) {
      const cleanedItem = { ...item } as any;
      if ('hostPhone' in cleanedItem) cleanedItem.hostPhone = stripLegacySamplePhone(cleanedItem.hostPhone) ?? '';
      if ('phone' in cleanedItem) cleanedItem.phone = stripLegacySamplePhone(cleanedItem.phone) ?? '';
      return cleanedItem as T;
    }
    const seedUpdatedTime = (seedItem as any).updatedAt
      ? new Date((seedItem as any).updatedAt).getTime()
      : 0;
    const itemUpdatedTime = (item as any).updatedAt
      ? new Date((item as any).updatedAt).getTime()
      : 0;
    const isUneditedLegacy =
      seedUpdatedTime > itemUpdatedTime ||
      (!(item as any).updatedAt &&
        Boolean((seedItem as any).posterUrl || (seedItem as any).businessId));
    const mergedBase = isUneditedLegacy
      ? {
          ...item,
          ...seedItem,
          bookedSlots: (item as any).bookedSlots || (seedItem as any).bookedSlots,
          bookedRanges: (item as any).bookedRanges || (seedItem as any).bookedRanges,
          rsvpCount: Math.max((item as any).rsvpCount || 0, (seedItem as any).rsvpCount || 0),
          volunteers: (item as any).volunteers || (seedItem as any).volunteers,
        }
      : {
          ...seedItem,
          ...item,
        };
    return {
      ...mergedBase,
      // Prefer seedItem phone and host numbers to eliminate stale cached group admin fallbacks
      hostPhone:
        stripLegacySamplePhone(
          (seedItem as any).hostPhone !== undefined ? (seedItem as any).hostPhone : (item as any).hostPhone
        ) ?? '',
      hostName: (seedItem as any).hostName !== undefined ? (seedItem as any).hostName : (item as any).hostName,
      phone:
        stripLegacySamplePhone(
          (seedItem as any).phone !== undefined ? (seedItem as any).phone : (item as any).phone
        ) ?? '',
      hostNameEn: (seedItem as any).hostNameEn ?? (item as any).hostNameEn,
      preferredContactLang:
        (seedItem as any).preferredContactLang ?? (item as any).preferredContactLang,
      websiteUrl: (item as any).websiteUrl ?? (seedItem as any).websiteUrl,
      whatsappGroupUrl: (item as any).whatsappGroupUrl ?? (seedItem as any).whatsappGroupUrl,
      mapUrl: (item as any).mapUrl ?? (seedItem as any).mapUrl,
      businessId: (seedItem as any).businessId ?? (item as any).businessId,
      posterUrl: (seedItem as any).posterUrl ?? (item as any).posterUrl,
      volunteers: (item as any).volunteers ?? (seedItem as any).volunteers,
      isBeitBina: (seedItem as any).isBeitBina ?? (item as any).isBeitBina,
      externalRegistrationUrl:
        (seedItem as any).externalRegistrationUrl ?? (item as any).externalRegistrationUrl,
    };
  });
  const savedIds = new Set(activeSaved.map((item) => item.id));
  const missingSeeds = seed.filter((item) => !savedIds.has(item.id));
  return [...missingSeeds, ...updatedSaved];
}

function loadStoreForEnvironment(env: AppEnvironment): EnvStore {
  const keys = getStorageKeys(env);
  const storedAnalytics = getStoredClickAnalytics(env);
  if (env === 'prod') {
    const savedEntities = readJsonOrFallback(keys.entities, PROD_ENTITIES);
    const savedBusinesses = readJsonOrFallback(keys.businesses, PROD_BUSINESSES);
    return {
      env: 'prod',
      entities: mergeWithSeedById(savedEntities, PROD_ENTITIES),
      businesses: mergeWithSeedById(savedBusinesses, PROD_BUSINESSES),
      bookings: readJsonOrFallback(keys.bookings, PROD_BOOKINGS),
      families: readJsonOrFallback(keys.families, PROD_FAMILIES),
      referrals: readJsonOrFallback(keys.referrals, []),
      analytics: storedAnalytics,
      userProfile: readJsonOrFallback(keys.profile, PROD_USER_PROFILE),
    };
  }
  const savedEntities = readJsonOrFallback(keys.entities, TEST_ENTITIES);
  const savedBusinesses = readJsonOrFallback(keys.businesses, TEST_BUSINESSES);
  const savedTestProfile = readJsonOrFallback(keys.profile, TEST_USER_PROFILE);
  const normalizedTestProfile =
    savedTestProfile.name === 'נאור (חבר קהילה)' ? TEST_USER_PROFILE : savedTestProfile;

  return {
    env: 'test',
    entities: mergeWithSeedById(savedEntities, TEST_ENTITIES),
    businesses: mergeWithSeedById(savedBusinesses, TEST_BUSINESSES),
    bookings: readJsonOrFallback(keys.bookings, TEST_BOOKINGS),
    families: readJsonOrFallback(keys.families, TEST_FAMILIES),
    referrals: readJsonOrFallback(keys.referrals, []),
    analytics: storedAnalytics,
    userProfile: normalizedTestProfile,
  };
}

export function App() {
  const [lang, setLang] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlLang = params.get('lang');
      if (urlLang === 'he' || urlLang === 'en') return urlLang;
    }
    const saved = typeof window !== 'undefined' ? localStorage.getItem('luz_lang_v2') : null;
    return saved === 'en' || saved === 'he' ? saved : 'en';
  });

  const [store, setStore] = useState<EnvStore>(() =>
    loadStoreForEnvironment(detectInitialEnvironment())
  );

  const [notificationConfig, setNotificationConfig] = useState<NotificationChannelsConfig>(() =>
    loadNotificationConfig()
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (
        tab === 'youth_center' ||
        tab === 'beit_bina' ||
        tab === 'businesses' ||
        tab === 'business_studio' ||
        tab === 'homes' ||
        tab === 'pricing' ||
        tab === 'explore' ||
        tab === 'events_admin' ||
        tab === 'provider'
      )
        return tab as ActiveTab;
      if (params.get('edit_event') || params.get('edit') || params.get('add_for_biz'))
        return 'events_admin';
      if (params.get('biz') || params.get('business') || window.location.hash.startsWith('#biz')) return 'businesses';
      if (window.location.hash === '#build-page' || window.location.hash === '#studio') return 'business_studio';
      if (window.location.hash === '#homes' || window.location.hash === '#rentals') return 'homes';
      if (params.get('bina_gate') || window.location.hash === '#beit-bina' || window.location.hash === '#bina')
        return 'beit_bina';
      if (params.get('gate') || params.get('checkin')) return 'youth_center';
      if (window.location.hash === '#youth-center' || window.location.hash === '#youth' || window.location.hash === '#gate') return 'youth_center';
    }
    return 'explore';
  });
  const [selectedEntity, setSelectedEntity] = useState<LuzEntity | null>(null);
  const [initialYouthEventId, setInitialYouthEventId] = useState<string | null>(null);
  const [initialBeitBinaEventId, setInitialBeitBinaEventId] = useState<string | null>(null);
  const [initialEditEntityId, setInitialEditEntityId] = useState<string | null>(null);
  const [studioCreateNew, setStudioCreateNew] = useState<boolean>(false);
  const [initialNewEntityPreset, setInitialNewEntityPreset] = useState<Partial<LuzEntity> | null>(null);
  const [authorizedBusinessId, setAuthorizedBusinessIdState] = useState<string | null>(() =>
    getAuthorizedBusinessId()
  );
  const [pendingAuthBusinessId, setPendingAuthBusinessId] = useState<string | null>(null);
  const [providerPasscodeInput, setProviderPasscodeInput] = useState<string>('');
  const [providerPasscodeError, setProviderPasscodeError] = useState<string>('');
  const [firestoreStatus, setFirestoreStatus] = useState<
    'disconnected' | 'connecting' | 'live' | 'error'
  >('disconnected');
  const [firestoreProjectId, setFirestoreProjectId] = useState<string>('');
  const [firebaseEpoch, setFirebaseEpoch] = useState<number>(0);

  // Admin Authentication State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [isYouthCenterAdmin, setIsYouthCenterAdmin] = useState<boolean>(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(() =>
    isAdminUnlockRequestedInUrl()
  );
  const [adminAuthError, setAdminAuthError] = useState<string>('');
  const [adminSigningIn, setAdminSigningIn] = useState<boolean>(false);
  const [showTermsModal, setShowTermsModal] = useState<boolean>(false);

  const { env: appEnv, entities, businesses, bookings, families, referrals, analytics, userProfile } = store;

  // Sync RTL/LTR direction & language preference (English LTR is default across PROD, TEST & Dev)
  useEffect(() => {
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    localStorage.setItem('luz_lang_v2', lang);
  }, [lang]);

  // Dynamic SEO Meta Tags & Schema.org JSON-LD Structured Data
  useEffect(() => {
    const bizIdFromUrl =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('biz') ||
          new URLSearchParams(window.location.search).get('business')
        : null;
    const activeBiz = bizIdFromUrl
      ? businesses.find((b) => b.id === bizIdFromUrl) || null
      : null;

    syncSeoAndStructuredData({
      activeTab,
      lang,
      entities,
      businesses,
      selectedEntity,
      selectedBusiness: activeBiz,
    });
  }, [activeTab, lang, entities, businesses, selectedEntity]);

  // Deep-linking: auto-open modal or gate if URL contains ?event=EVENT_ID or ?gate=EVENT_ID
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const binaGateId = params.get('bina_gate');
    if (binaGateId) {
      setActiveTab('beit_bina');
      setInitialBeitBinaEventId(binaGateId);
      setSelectedEntity(null);
      return;
    }
    const gateId = params.get('gate') || params.get('checkin');
    if (gateId) {
      setActiveTab('youth_center');
      setInitialYouthEventId(gateId);
      setSelectedEntity(null);
      return;
    }
    const bizId = params.get('biz') || params.get('business');
    if (bizId) {
      setActiveTab('businesses');
      setSelectedEntity(null);
      return;
    }
    const tabParam = params.get('tab');
    if (tabParam === 'events_admin' || tabParam === 'provider') {
      setActiveTab(tabParam as ActiveTab);
      setSelectedEntity(null);
      return;
    }
    const editEventParam = params.get('edit_event') || params.get('edit');
    if (editEventParam) {
      const matchedEvt = entities.find((e) => e.id === editEventParam);
      setInitialEditEntityId(editEventParam);
      if (matchedEvt?.businessId) {
        setPendingAuthBusinessId(matchedEvt.businessId);
      }
      setActiveTab('events_admin');
      setSelectedEntity(null);
      return;
    }
    const addForBizParam = params.get('add_for_biz');
    if (addForBizParam) {
      const matchedBiz = businesses.find((b) => b.id === addForBizParam);
      setPendingAuthBusinessId(addForBizParam);
      if (matchedBiz) {
        setInitialNewEntityPreset({
          businessId: matchedBiz.id,
          hostName: matchedBiz.businessNameEn || matchedBiz.ownerNameEn,
          hostPhone: matchedBiz.phone,
          area: matchedBiz.area,
          locationDetailsHe: matchedBiz.locationDetailsHe,
          locationDetailsEn: matchedBiz.locationDetailsEn,
          mapUrl: matchedBiz.mapUrl,
          whatsappGroupUrl: matchedBiz.whatsappGroupUrl,
          imageUrl: matchedBiz.posterUrl || matchedBiz.imageUrl,
          tags: [matchedBiz.specialtyEn || 'Community', matchedBiz.area],
        });
      } else {
        setInitialNewEntityPreset({ businessId: addForBizParam });
      }
      setActiveTab('events_admin');
      setSelectedEntity(null);
      return;
    }
    const passcodeParam = params.get('passcode') || params.get('code');
    const targetBizIdForCode = params.get('biz') || params.get('business');
    if (passcodeParam && targetBizIdForCode) {
      const targetBiz = businesses.find((b) => b.id === targetBizIdForCode);
      if (targetBiz && verifyBusinessHostPasscode(targetBiz, passcodeParam)) {
        setAuthorizedBusinessId(targetBiz.id);
        setAuthorizedBusinessIdState(targetBiz.id);
      }
    }
    const eventId = params.get('event');
    if (eventId) {
      const match =
        entities.find((e) => e.id === eventId) ||
        CORE_YOUTH_CENTER_EVENTS.find((e) => e.id === eventId) ||
        CORE_BEIT_BINA_EVENTS.find((e) => e.id === eventId);
      if (match) {
        if (match.isBeitBina || match.id.startsWith('bina-')) {
          setActiveTab('beit_bina');
          setInitialBeitBinaEventId(match.id);
          setSelectedEntity(null);
        } else if (match.isYouthCenter || match.id.startsWith('yc-')) {
          setActiveTab('youth_center');
          setInitialYouthEventId(match.id);
          setSelectedEntity(null);
        } else {
          setSelectedEntity(match);
        }
      }
    }
  }, [entities, businesses]);

  // Zero-Secret Auto-Discovery when hosted on Firebase Hosting (/__/firebase/init.json)
  useEffect(() => {
    void autoDiscoverFirebaseHostingConfig().then((discovered) => {
      if (discovered) {
        setFirebaseEpoch((n) => n + 1);
      }
    });
  }, []);

  // Subscribe to Firebase Auth & strictly lock non-admins to PROD and non-Admin tabs
  useEffect(() => {
    const unsubscribeAuth = subscribeToAdminAuth((authState) => {
      setIsAdminAuthenticated(authState.isAdmin);
      setIsSuperAdmin(authState.isSuperAdmin);
      setIsYouthCenterAdmin(authState.isYouthCenterAdmin);
      setAdminEmail(authState.email);
      if (!authState.isAdmin) {
        setActiveTab((prev) => (['admin'].includes(prev) ? 'explore' : prev));
        setStore((prev) => (prev.env === 'test' ? loadStoreForEnvironment('prod') : prev));
      } else if (!authState.isSuperAdmin) {
        // Matnas/Youth Center admins are strictly limited to Youth Center only
        setActiveTab((prev) =>
          ['admin', 'ben'].includes(prev) ? 'youth_center' : prev
        );
        setStore((prev) => (prev.env === 'test' ? loadStoreForEnvironment('prod') : prev));
      }
    });
    return () => unsubscribeAuth();
  }, [firebaseEpoch]);

  // Real-time Cloud Firestore Subscription for active environment (/envs/{prod|test}/*)
  useEffect(() => {
    const safeEnv: AppEnvironment = isAdminAuthenticated ? appEnv : 'prod';
    const unsubscribe = subscribeToEnvironmentFirestore(safeEnv, {
      onEntities: (cloudEntities) => {
        setStore((prev) =>
          prev.env === safeEnv
            ? { ...prev, entities: mergeWithSeedById(cloudEntities, prev.entities) }
            : prev
        );
      },
      onBusinesses: (cloudBusinesses) => {
        setStore((prev) =>
          prev.env === safeEnv
            ? { ...prev, businesses: mergeWithSeedById(cloudBusinesses, prev.businesses) }
            : prev
        );
      },
      onBookings: (cloudBookings) => {
        setStore((prev) =>
          prev.env === safeEnv ? { ...prev, bookings: cloudBookings } : prev
        );
      },
      onFamilies: (cloudFamilies) => {
        setStore((prev) =>
          prev.env === safeEnv ? { ...prev, families: cloudFamilies } : prev
        );
      },
      onReferrals: (cloudReferrals) => {
        setStore((prev) =>
          prev.env === safeEnv ? { ...prev, referrals: cloudReferrals } : prev
        );
      },
      onAnalytics: (cloudAnalytics) => {
        setStore((prev) =>
          prev.env === safeEnv ? { ...prev, analytics: cloudAnalytics } : prev
        );
      },
      onStatusChange: (status, detail) => {
        setFirestoreStatus(status);
        if (detail) setFirestoreProjectId(detail);
      },
    });
    return () => unsubscribe();
  }, [appEnv, firebaseEpoch, isAdminAuthenticated]);

  // Persist strictly to the active environment's isolated storage namespace
  useEffect(() => {
    const keys = getStorageKeys(store.env);
    localStorage.setItem(keys.entities, JSON.stringify(store.entities));
    localStorage.setItem(keys.businesses, JSON.stringify(store.businesses));
    localStorage.setItem(keys.bookings, JSON.stringify(store.bookings));
    localStorage.setItem(keys.families, JSON.stringify(store.families));
    localStorage.setItem(keys.referrals, JSON.stringify(store.referrals));
    localStorage.setItem(keys.profile, JSON.stringify(store.userProfile));
  }, [store]);

  const isHe = lang === 'he';

  useEffect(() => {
    if (appEnv !== 'test' && activeTab === 'ben') {
      setActiveTab('explore');
    }
  }, [appEnv, activeTab]);

  const handleSwitchEnvironment = (nextEnv: AppEnvironment) => {
    if (nextEnv === 'test' && !isSuperAdmin) return;
    if (nextEnv === appEnv) return;
    setSelectedEntity(null);
    if (nextEnv !== 'test' && activeTab === 'ben') {
      setActiveTab('explore');
    }
    updateUrlForEnvironment(nextEnv);
    setStore(loadStoreForEnvironment(nextEnv));
  };

  const handleAdminSignIn = async () => {
    setAdminAuthError('');
    setAdminSigningIn(true);
    const res = await signInAsLuzAdmin();
    setAdminSigningIn(false);
    if (res.ok) {
      const email = res.email || AUTHORIZED_ADMIN_EMAIL;
      const superAdmin = Boolean(res.isSuperAdmin);
      const ycAdmin = Boolean(res.isYouthCenterAdmin);
      setIsAdminAuthenticated(true);
      setIsSuperAdmin(superAdmin);
      setIsYouthCenterAdmin(ycAdmin);
      setAdminEmail(email);
      setShowAdminLoginModal(false);
      if (!superAdmin) {
        setActiveTab('youth_center');
      } else if (activeTab !== 'youth_center') {
        setActiveTab('admin');
      }
    } else {
      setAdminAuthError((isHe ? res.errorHe : res.errorEn) || 'Sign-in failed');
    }
  };

  const handleAdminSignOut = async () => {
    await signOutLuzAdmin();
    setIsAdminAuthenticated(false);
    setIsSuperAdmin(false);
    setIsYouthCenterAdmin(false);
    setAdminEmail(null);
    if (['admin'].includes(activeTab)) {
      setActiveTab('explore');
    }
    if (appEnv === 'test') {
      updateUrlForEnvironment('prod');
      setStore(loadStoreForEnvironment('prod'));
    }
  };

  const handleEditEventFromProfile = (event: LuzEntity) => {
    const targetBizId = event.businessId || null;
    if (!isSuperAdmin && authorizedBusinessId !== targetBizId) {
      setPendingAuthBusinessId(targetBizId);
    }
    setInitialEditEntityId(event.id);
    setActiveTab('events_admin');
  };

  const handleAddEventForBusiness = (biz: CommunityBusiness) => {
    if (!isSuperAdmin && authorizedBusinessId !== biz.id) {
      setPendingAuthBusinessId(biz.id);
    }
    setInitialNewEntityPreset({
      businessId: biz.id,
      hostName: biz.businessNameEn || (isHe ? biz.businessNameHe : biz.businessNameEn),
      hostPhone: biz.phone,
      area: biz.area,
      locationDetailsHe: biz.locationDetailsHe,
      locationDetailsEn: biz.locationDetailsEn,
      mapUrl: biz.mapUrl,
      whatsappGroupUrl: biz.whatsappGroupUrl,
      imageUrl: biz.posterUrl || biz.imageUrl,
      tags: [biz.specialtyEn || 'Community', biz.area],
    });
    setActiveTab('events_admin');
  };

  const handleProviderPasscodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedBizId = pendingAuthBusinessId || businesses[0]?.id;
    const targetBiz = businesses.find((b) => b.id === selectedBizId);
    if (targetBiz && verifyBusinessHostPasscode(targetBiz, providerPasscodeInput)) {
      setAuthorizedBusinessId(targetBiz.id);
      setAuthorizedBusinessIdState(targetBiz.id);
      setPendingAuthBusinessId(null);
      setProviderPasscodeError('');
      setProviderPasscodeInput('');
      const nowIso = new Date().toISOString();
      const updatedTargetBiz: CommunityBusiness = {
        ...targetBiz,
        lastProviderLoginAt: nowIso,
        onboardingStatus:
          !targetBiz.onboardingStatus || targetBiz.onboardingStatus === 'pre_onboarded'
            ? 'active_partner'
            : targetBiz.onboardingStatus,
        onboardedAt: targetBiz.onboardedAt || nowIso,
      };
      setStore((prev) => ({
        ...prev,
        businesses: prev.businesses.map((b) => (b.id === updatedTargetBiz.id ? updatedTargetBiz : b)),
      }));
      void saveDocumentToFirestore(appEnv, 'businesses', updatedTargetBiz);
      handleTrackClick({
        eventType: 'provider_login_success',
        targetType: 'business',
        targetId: targetBiz.id,
        targetTitleHe: targetBiz.businessNameHe,
        targetTitleEn: targetBiz.businessNameEn,
        providerName: targetBiz.ownerNameEn,
        area: targetBiz.area,
        metadata: { authMethod: 'passcode' },
      });
    } else {
      handleTrackClick({
        eventType: 'provider_login_failed',
        targetType: 'business',
        targetId: targetBiz?.id || selectedBizId || 'unknown',
        targetTitleHe: targetBiz?.businessNameHe || '',
        targetTitleEn: targetBiz?.businessNameEn || '',
        metadata: { authMethod: 'passcode', reason: 'invalid_code' },
      });
      setProviderPasscodeError(
        isHe
          ? 'קוד שגוי עבור עסק זה. הזינו את קוד העסק הייעודי או התחברו עם חשבון ה-Google המשויך.'
          : 'Invalid host code for this business. Enter your business host code or sign in with your linked Google account.'
      );
    }
  };

  const handleBusinessOwnerGoogleSignIn = async (explicitBizId?: string) => {
    setProviderPasscodeError('');
    const res = await signInBusinessOwnerWithGoogle();
    if (!res.ok || !res.email) {
      setProviderPasscodeError((isHe ? res.errorHe : res.errorEn) || 'Google sign-in failed');
      return;
    }

    const email = res.email.trim().toLowerCase();
    setAdminEmail(email);

    const targetBizId = explicitBizId || pendingAuthBusinessId;
    const matchedBiz = targetBizId
      ? businesses.find((b) => b.id === targetBizId)
      : businesses.find((b) => (b.ownerEmail || '').trim().toLowerCase() === email);

    if (isSuperAdminEmail(email)) {
      setPendingAuthBusinessId(null);
      handleTrackClick({
        eventType: 'provider_login_success',
        targetType: 'general',
        targetId: matchedBiz?.id || 'super_admin',
        metadata: { authMethod: 'google_super_admin', ownerEmail: email },
      });
      return;
    }

    if (matchedBiz && (matchedBiz.ownerEmail || '').trim().toLowerCase() === email) {
      setAuthorizedBusinessId(matchedBiz.id);
      setAuthorizedBusinessIdState(matchedBiz.id);
      setPendingAuthBusinessId(null);
      setProviderPasscodeError('');
      const nowIso = new Date().toISOString();
      const updatedMatchedBiz: CommunityBusiness = {
        ...matchedBiz,
        lastProviderLoginAt: nowIso,
        onboardingStatus:
          !matchedBiz.onboardingStatus || matchedBiz.onboardingStatus === 'pre_onboarded'
            ? 'active_partner'
            : matchedBiz.onboardingStatus,
        onboardedAt: matchedBiz.onboardedAt || nowIso,
      };
      setStore((prev) => ({
        ...prev,
        businesses: prev.businesses.map((b) =>
          b.id === updatedMatchedBiz.id ? updatedMatchedBiz : b
        ),
      }));
      void saveDocumentToFirestore(appEnv, 'businesses', updatedMatchedBiz);
      handleTrackClick({
        eventType: 'provider_login_success',
        targetType: 'business',
        targetId: matchedBiz.id,
        targetTitleHe: matchedBiz.businessNameHe,
        targetTitleEn: matchedBiz.businessNameEn,
        providerName: matchedBiz.ownerNameEn,
        area: matchedBiz.area,
        metadata: { authMethod: 'google', ownerEmail: email },
      });
    } else {
      handleTrackClick({
        eventType: 'provider_login_failed',
        targetType: 'business',
        targetId: matchedBiz?.id || targetBizId || 'unlinked',
        targetTitleHe: matchedBiz?.businessNameHe || '',
        targetTitleEn: matchedBiz?.businessNameEn || '',
        metadata: { authMethod: 'google', attemptedEmail: email, reason: 'email_not_linked' },
      });
      setProviderPasscodeError(
        isHe
          ? `החשבון ${email} אינו משויך כבעלים לעסק זה. פנו לצוות WADO לשיוך המייל.`
          : `Google account ${email} is not linked as the owner of this business. Contact WADO ops to link your email.`
      );
    }
  };

  const handleConfirmBooking = (
    newBk: Omit<BookingRecord, 'id' | 'createdAt' | 'status'>
  ) => {
    const rl = enforceRateLimit('booking_submit');
    if (!rl.allowed) {
      alert(isHe ? rl.errorHe : rl.errorEn);
      return;
    }

    const phoneCheck = sanitizeAndValidatePhone(newBk.customerPhone);
    if (!phoneCheck.valid) {
      alert(isHe ? 'מספר טלפון לא תקין.' : 'Invalid phone number.');
      return;
    }

    const record: BookingRecord = {
      ...newBk,
      customerName: sanitizeInputText(newBk.customerName, 100),
      customerPhone: phoneCheck.cleaned,
      participantsCount: Math.max(1, Math.min(20, Number(newBk.participantsCount) || 1)),
      id: `bk-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'confirmed',
    };

    let updatedEntityToSync: LuzEntity | null = null;

    setStore((prev) => ({
      ...prev,
      bookings: [record, ...prev.bookings],
      entities: prev.entities.map((ent) => {
        if (ent.id !== newBk.entityId) return ent;
        const updated = { ...ent, rsvpCount: ent.rsvpCount + record.participantsCount };

        if (
          (ent.type === 'service' ||
            ent.availability?.enabled ||
            (ent.timeSlots && ent.timeSlots.length > 0)) &&
          newBk.selectedDate &&
          newBk.selectedSlot
        ) {
          const prevSlots = ent.bookedSlots?.[newBk.selectedDate] || [];
          if (!prevSlots.includes(newBk.selectedSlot)) {
            updated.bookedSlots = {
              ...(ent.bookedSlots || {}),
              [newBk.selectedDate]: [...prevSlots, newBk.selectedSlot],
            };
          }
        }

        if (ent.type === 'rental' && newBk.rentalFrom && newBk.rentalTo) {
          updated.bookedRanges = [
            ...(ent.bookedRanges || []),
            {
              from: newBk.rentalFrom,
              to: newBk.rentalTo,
              guestName: record.customerName,
            },
          ];
        }

        updatedEntityToSync = updated;
        return updated;
      }),
    }));

    void saveDocumentToFirestore(appEnv, 'bookings', record);
    if (updatedEntityToSync) {
      void saveDocumentToFirestore(appEnv, 'entities', updatedEntityToSync);
    }

    const matchedEnt = entities.find((e) => e.id === newBk.entityId);
    const cleanEntPhone = (matchedEnt?.hostPhone || '').replace(/[^0-9]/g, '');
    const validEntPhone: string =
      cleanEntPhone.length >= 8 && matchedEnt?.hostPhone ? matchedEnt.hostPhone : '';
    handleTrackReferral({
      referralCode: record.referralCode || createBookingReferralCode(),
      actionType:
        matchedEnt?.type === 'rental'
          ? 'rental_booking'
          : newBk.selectedSlot
          ? 'slot_booking'
          : 'event_rsvp',
      providerId: matchedEnt?.businessId || matchedEnt?.id || newBk.entityId,
      providerNameHe: matchedEnt?.titleHe || newBk.entityTitleHe,
      providerNameEn: matchedEnt?.titleEn || newBk.entityTitleEn,
      ownerOrHostName: matchedEnt?.hostName || 'Community Host',
      providerPhone: validEntPhone,
      providerCategoryOrType: matchedEnt?.type || newBk.entityType,
      area: matchedEnt?.area || 'Colomb',
      providerContactLang: 'en',
      customerName: record.customerName,
      customerPhone: record.customerPhone,
      serviceOrDateSummary: `${newBk.selectedServiceOffer || newBk.entityTitleEn} | ${
        newBk.selectedDate || matchedEnt?.date || ''
      } ${newBk.selectedSlot || matchedEnt?.startTime || ''} | ${record.participantsCount} pax | ${
        record.totalPrice
      } ${record.currency}${record.notes ? ` | Notes: ${record.notes}` : ''}`,
    });
  };

  const handleAddEntity = (newEntity: LuzEntity) => {
    const rl = enforceRateLimit('entity_create');
    if (!rl.allowed) {
      alert(isHe ? rl.errorHe : rl.errorEn);
      return;
    }

    const phoneCheck = sanitizeAndValidatePhone(newEntity.hostPhone);
    const sanitizedEntity: LuzEntity = {
      ...newEntity,
      titleHe: sanitizeInputText(newEntity.titleHe, 180),
      titleEn: sanitizeInputText(newEntity.titleEn || newEntity.titleHe, 180),
      descriptionHe: sanitizeInputText(newEntity.descriptionHe, 1500),
      descriptionEn: sanitizeInputText(newEntity.descriptionEn || newEntity.descriptionHe, 1500),
      hostName: sanitizeInputText(newEntity.hostName, 100),
      hostPhone: phoneCheck.valid ? phoneCheck.cleaned : '+972-50-000-0000',
      priceAmount: Math.max(0, Math.min(500000, Number(newEntity.priceAmount) || 0)),
    };

    setStore((prev) => ({
      ...prev,
      entities: [sanitizedEntity, ...prev.entities],
    }));
    void saveDocumentToFirestore(appEnv, 'entities', sanitizedEntity);

    handleTrackClick({
      eventType: 'provider_event_create',
      targetType: 'event',
      targetId: sanitizedEntity.id,
      targetTitleHe: sanitizedEntity.titleHe,
      targetTitleEn: sanitizedEntity.titleEn,
      providerName: sanitizedEntity.hostName,
      area: sanitizedEntity.area,
      metadata: {
        businessId: sanitizedEntity.businessId || '',
        actorEmail: adminEmail || '',
      },
    });
  };

  const handleUpdateEntity = (updatedEntity: LuzEntity) => {
    const existing = entities.find((e) => e.id === updatedEntity.id);
    // Strict tenant isolation: non-admin users can ONLY update their own business events
    if (!isSuperAdmin && !isYouthCenterAdmin) {
      if (!authorizedBusinessId || (existing && existing.businessId !== authorizedBusinessId)) {
        return;
      }
    }
    const phoneCheck = sanitizeAndValidatePhone(updatedEntity.hostPhone);
    const sanitized: LuzEntity = {
      ...updatedEntity,
      businessId:
        !isSuperAdmin && !isYouthCenterAdmin
          ? authorizedBusinessId || existing?.businessId
          : updatedEntity.businessId,
      titleHe: sanitizeInputText(updatedEntity.titleHe, 200),
      titleEn: sanitizeInputText(updatedEntity.titleEn || updatedEntity.titleHe, 200),
      descriptionHe: sanitizeInputText(updatedEntity.descriptionHe, 5000),
      descriptionEn: sanitizeInputText(updatedEntity.descriptionEn || updatedEntity.descriptionHe, 5000),
      hostName: sanitizeInputText(updatedEntity.hostName, 100),
      hostPhone: phoneCheck.valid ? phoneCheck.cleaned : updatedEntity.hostPhone,
      priceAmount: Math.max(0, Math.min(500000, Number(updatedEntity.priceAmount) || 0)),
    };

    setStore((prev) => {
      const exists = prev.entities.some((e) => e.id === sanitized.id);
      return {
        ...prev,
        entities: exists
          ? prev.entities.map((e) => (e.id === sanitized.id ? sanitized : e))
          : [sanitized, ...prev.entities],
      };
    });
    void saveDocumentToFirestore(appEnv, 'entities', sanitized);

    handleTrackClick({
      eventType: 'provider_event_edit',
      targetType: 'event',
      targetId: sanitized.id,
      targetTitleHe: sanitized.titleHe,
      targetTitleEn: sanitized.titleEn,
      providerName: sanitized.hostName,
      area: sanitized.area,
      metadata: {
        businessId: sanitized.businessId || '',
        actorEmail: adminEmail || '',
      },
    });
  };

  const handleDeleteEntity = (entityId: string) => {
    const existing = entities.find((e) => e.id === entityId);
    // Strict tenant isolation: non-admin users can ONLY delete their own business events
    if (!isSuperAdmin && !isYouthCenterAdmin) {
      if (!authorizedBusinessId || !existing || existing.businessId !== authorizedBusinessId) {
        return;
      }
    }
    setStore((prev) => ({
      ...prev,
      entities: prev.entities.filter((e) => e.id !== entityId),
    }));
    void deleteDocumentFromFirestore(appEnv, 'entities', entityId);

    handleTrackClick({
      eventType: 'provider_event_delete',
      targetType: 'event',
      targetId: entityId,
      targetTitleHe: existing?.titleHe || entityId,
      targetTitleEn: existing?.titleEn || entityId,
      providerName: existing?.hostName || '',
      metadata: {
        businessId: existing?.businessId || '',
        actorEmail: adminEmail || '',
      },
    });
  };

  const handleAddBusiness = (newBiz: CommunityBusiness) => {
    const rl = enforceRateLimit('business_create');
    if (!rl.allowed) {
      alert(isHe ? rl.errorHe : rl.errorEn);
      return;
    }

    const phoneCheck = sanitizeAndValidatePhone(newBiz.phone);
    const sanitizedBiz: CommunityBusiness = {
      ...newBiz,
      businessNameHe: sanitizeInputText(newBiz.businessNameHe, 160),
      businessNameEn: sanitizeInputText(newBiz.businessNameEn || newBiz.businessNameHe, 160),
      ownerNameHe: sanitizeInputText(newBiz.ownerNameHe, 100),
      ownerNameEn: sanitizeInputText(newBiz.ownerNameEn || newBiz.ownerNameHe, 100),
      bioHe: sanitizeInputText(newBiz.bioHe, 1500),
      bioEn: sanitizeInputText(newBiz.bioEn || newBiz.bioHe, 1500),
      phone: phoneCheck.valid ? phoneCheck.cleaned : newBiz.phone,
      // Enforce billing integrity: non-admins cannot self-approve paid plans or landing pages
      setupFeePaid: isSuperAdmin ? Boolean(newBiz.setupFeePaid) : false,
      isFoundingPartner: isSuperAdmin ? Boolean(newBiz.isFoundingPartner) : false,
      planTier: isSuperAdmin ? newBiz.planTier || 'free' : 'free',
    };

    setStore((prev) => ({
      ...prev,
      businesses: [sanitizedBiz, ...prev.businesses],
    }));
    void saveDocumentToFirestore(appEnv, 'businesses', sanitizedBiz);
  };

  const handleBookBusinessSlot = (
    businessId: string,
    newBk: Omit<BookingRecord, 'id' | 'createdAt' | 'status'>
  ) => {
    const rl = enforceRateLimit('booking_submit');
    if (!rl.allowed) {
      alert(isHe ? rl.errorHe : rl.errorEn);
      return;
    }

    const phoneCheck = sanitizeAndValidatePhone(newBk.customerPhone);
    const record: BookingRecord = {
      ...newBk,
      customerName: sanitizeInputText(newBk.customerName, 100),
      customerPhone: phoneCheck.valid ? phoneCheck.cleaned : newBk.customerPhone,
      id: `bk-biz-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'confirmed',
    };

    let updatedBizToSync: CommunityBusiness | null = null;

    setStore((prev) => ({
      ...prev,
      bookings: [record, ...prev.bookings],
      businesses: prev.businesses.map((biz) => {
        if (biz.id !== businessId) return biz;
        if (!newBk.selectedDate || !newBk.selectedSlot) return biz;
        const existing = biz.bookedSlots[newBk.selectedDate] || [];
        if (existing.includes(newBk.selectedSlot)) return biz;
        const updatedBiz = {
          ...biz,
          bookedSlots: {
            ...biz.bookedSlots,
            [newBk.selectedDate]: [...existing, newBk.selectedSlot],
          },
        };
        updatedBizToSync = updatedBiz;
        return updatedBiz;
      }),
    }));

    void saveDocumentToFirestore(appEnv, 'bookings', record);
    if (updatedBizToSync) {
      void saveDocumentToFirestore(appEnv, 'businesses', updatedBizToSync);
    }

    const matchedBiz = businesses.find((b) => b.id === businessId);
    const cleanPhone = (matchedBiz?.phone || '').replace(/[^0-9]/g, '');
    const validProviderPhone: string =
      cleanPhone.length >= 8 && matchedBiz?.phone ? matchedBiz.phone : '';

    handleTrackReferral({
      referralCode: record.referralCode || createBookingReferralCode(),
      actionType: 'slot_booking',
      providerId: matchedBiz?.id || businessId,
      providerNameHe: matchedBiz?.businessNameHe || newBk.entityTitleHe,
      providerNameEn: matchedBiz?.businessNameEn || newBk.entityTitleEn,
      ownerOrHostName: matchedBiz?.ownerNameEn || matchedBiz?.ownerNameHe || 'Business Owner',
      providerPhone: validProviderPhone,
      providerOnboarded: matchedBiz?.onboardingStatus === 'active_partner',
      providerCategoryOrType: matchedBiz?.category || 'business',
      area: matchedBiz?.area || 'Colomb',
      providerContactLang: 'en',
      customerName: record.customerName,
      customerPhone: record.customerPhone,
      serviceOrDateSummary: `${newBk.selectedServiceOffer || matchedBiz?.specialtyEn || newBk.entityTitleEn} | ${
        newBk.selectedDate || ''
      } ${newBk.selectedSlot || ''} | ${record.totalPrice} ${record.currency}${
        record.notes ? ` | Notes: ${record.notes}` : ''
      }`,
    });
  };

  const handleUpdateBusiness = (updatedBiz: CommunityBusiness) => {
    const prevBiz = businesses.find((b) => b.id === updatedBiz.id);
    // Strict tenant isolation: non-admin users can only update their own authorized business
    if (!isSuperAdmin && (!authorizedBusinessId || updatedBiz.id !== authorizedBusinessId)) {
      return;
    }
    const sanitizedBiz: CommunityBusiness = {
      ...updatedBiz,
      businessNameHe: sanitizeInputText(updatedBiz.businessNameHe, 150),
      businessNameEn: sanitizeInputText(updatedBiz.businessNameEn || updatedBiz.businessNameHe, 150),
      ownerNameHe: sanitizeInputText(updatedBiz.ownerNameHe, 100),
      ownerNameEn: sanitizeInputText(updatedBiz.ownerNameEn || updatedBiz.ownerNameHe, 100),
      ownerEmail: updatedBiz.ownerEmail ? updatedBiz.ownerEmail.trim().toLowerCase() : undefined,
      bioHe: sanitizeInputText(updatedBiz.bioHe, 2000),
      bioEn: sanitizeInputText(updatedBiz.bioEn || updatedBiz.bioHe, 2000),
      // Non-admin hosts cannot self-escalate billing tier or paid landing page status
      setupFeePaid: isSuperAdmin ? updatedBiz.setupFeePaid : prevBiz?.setupFeePaid,
      isFoundingPartner: isSuperAdmin ? updatedBiz.isFoundingPartner : prevBiz?.isFoundingPartner,
      planTier: isSuperAdmin ? updatedBiz.planTier : prevBiz?.planTier,
      verifiedCommunityMember: isSuperAdmin
        ? updatedBiz.verifiedCommunityMember
        : prevBiz?.verifiedCommunityMember ?? false,
    };
    setStore((prev) => ({
      ...prev,
      businesses: prev.businesses.map((b) =>
        b.id === sanitizedBiz.id ? sanitizedBiz : b
      ),
    }));
    void saveDocumentToFirestore(appEnv, 'businesses', sanitizedBiz);

    const ownerEmailChanged = (prevBiz?.ownerEmail || '') !== (sanitizedBiz.ownerEmail || '');
    const onboardingStatusChanged =
      (prevBiz?.onboardingStatus || 'pre_onboarded') !==
      (sanitizedBiz.onboardingStatus || 'pre_onboarded');
    handleTrackClick({
      eventType: onboardingStatusChanged
        ? 'provider_onboarding_status_change'
        : ownerEmailChanged
        ? 'provider_owner_email_assigned'
        : 'provider_availability_update',
      targetType: 'business',
      targetId: sanitizedBiz.id,
      targetTitleHe: sanitizedBiz.businessNameHe,
      targetTitleEn: sanitizedBiz.businessNameEn,
      providerName: sanitizedBiz.ownerNameEn,
      area: sanitizedBiz.area,
      metadata: {
        ownerEmail: sanitizedBiz.ownerEmail || '',
        onboardingStatus: sanitizedBiz.onboardingStatus || 'pre_onboarded',
        actorEmail: adminEmail || '',
      },
    });
  };

  const handleUpdateNotificationConfig = (next: NotificationChannelsConfig) => {
    setNotificationConfig(next);
    saveNotificationConfig(next);
  };

  const handleTrackReferral = (
    partial: Omit<LeadReferralEvent, 'id' | 'createdAt' | 'channelsDispatched' | 'environment'>
  ) => {
    const rl = enforceRateLimit('referral_dispatch');
    if (!rl.allowed) return;

    const shouldSendReal =
      appEnv === 'prod' || notificationConfig.sendRealAlertsInTestEnv;

    const activeChannels: Array<'webhook' | 'telegram' | 'email'> = [];
    if (shouldSendReal) {
      if (notificationConfig.enableEmail && notificationConfig.adminEmail.trim()) {
        activeChannels.push('email');
      }
      if (notificationConfig.enableWebhook && notificationConfig.webhookUrl.trim()) {
        activeChannels.push('webhook');
      }
      if (
        notificationConfig.enableTelegram &&
        notificationConfig.telegramBotToken.trim() &&
        notificationConfig.telegramChatId.trim()
      ) {
        activeChannels.push('telegram');
      }
    }

    const fullEvent: LeadReferralEvent = {
      ...partial,
      providerNameHe: sanitizeInputText(partial.providerNameHe, 160),
      providerNameEn: sanitizeInputText(partial.providerNameEn, 160),
      ownerOrHostName: sanitizeInputText(partial.ownerOrHostName, 100),
      customerName: partial.customerName ? sanitizeInputText(partial.customerName, 100) : undefined,
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      environment: appEnv,
      channelsDispatched: activeChannels,
      createdAt: new Date().toISOString(),
    };

    setStore((prev) => ({
      ...prev,
      referrals: [fullEvent, ...prev.referrals],
    }));

    void saveDocumentToFirestore(appEnv, 'referrals', fullEvent);
    void dispatchLeadReferralAlerts(fullEvent, notificationConfig);
  };

  const handleTrackClick = (
    eventData: Omit<ClickAnalyticsEvent, 'id' | 'sessionId' | 'timestamp' | 'environment'>
  ) => {
    const fullEvent = recordClickAnalyticsEvent(appEnv, eventData);
    setStore((prev) => ({
      ...prev,
      analytics: [fullEvent, ...prev.analytics.filter((e) => e.id !== fullEvent.id)],
    }));
    void saveDocumentToFirestore(appEnv, 'analytics', fullEvent);
  };

  const handleClearAnalytics = () => {
    clearStoredClickAnalytics(appEnv);
    setStore((prev) => ({
      ...prev,
      analytics: [],
    }));
  };

  const handleRegisterFamily = (fam: Omit<YouthCenterFamily, 'id' | 'createdAt'>) => {
    const rl = enforceRateLimit('signup_registration');
    if (!rl.allowed) {
      alert(isHe ? rl.errorHe : rl.errorEn);
      return;
    }

    const phoneCheck = sanitizeAndValidatePhone(fam.parentPhone);
    if (!phoneCheck.valid) {
      alert(isHe ? 'מספר טלפון הורה לא תקין.' : 'Invalid parent phone number.');
      return;
    }

    const newFam: YouthCenterFamily = {
      ...fam,
      parentName: sanitizeInputText(fam.parentName, 100),
      parentPhone: phoneCheck.cleaned,
      children: fam.children.slice(0, 10).map((c) => ({
        ...c,
        name: sanitizeInputText(c.name, 60),
        age: Math.max(0, Math.min(18, Number(c.age) || 5)),
        grade: sanitizeInputText(c.grade, 40),
        interests: sanitizeInputText(c.interests, 200),
      })),
      id: `fam-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setStore((prev) => ({
      ...prev,
      families: [newFam, ...prev.families],
    }));

    void saveDocumentToFirestore(appEnv, 'families', newFam);

    const refCode = createBookingReferralCode();
    handleTrackReferral({
      referralCode: refCode,
      actionType: 'youth_center_signup',
      providerId: 'youth-center-goa',
      providerNameHe: 'מרכז הנוער והילדים — קהילת גואה',
      providerNameEn: 'Goa Community Youth Center',
      ownerOrHostName: 'צוות המתנ"ס',
      providerPhone: fam.parentPhone,
      providerCategoryOrType: 'מרכז הנוער (רישום משפחה)',
      area: fam.area,
      providerContactLang: 'he',
      customerName: fam.parentName,
      customerPhone: fam.parentPhone,
      serviceOrDateSummary: `${fam.children.length} ילדים (${fam.children
        .map((c) => `${c.name} גיל ${c.age}`)
        .join(', ')})`,
    });
  };

  const handleUpdateProfile = (profile: UserProfile) => {
    setStore((prev) => ({
      ...prev,
      userProfile: profile,
    }));
  };

  const handleToggleProviderSync = (entityId: string) => {
    let toggledEntity: LuzEntity | null = null;
    setStore((prev) => ({
      ...prev,
      entities: prev.entities.map((ent) => {
        if (ent.id !== entityId) return ent;
        const next: LuzEntity = {
          ...ent,
          calendarSyncStatus:
            ent.calendarSyncStatus === 'connected' ? 'manual' : 'connected',
        };
        toggledEntity = next;
        return next;
      }),
    }));
    if (toggledEntity) {
      void saveDocumentToFirestore(appEnv, 'entities', toggledEntity);
    }
  };

  const handleResetEnvironment = () => {
    const keys = getStorageKeys(appEnv);
    Object.values(keys).forEach((k) => localStorage.removeItem(k));
    if (appEnv === 'prod') {
      setStore({
        env: 'prod',
        entities: PROD_ENTITIES,
        businesses: PROD_BUSINESSES,
        bookings: PROD_BOOKINGS,
        families: PROD_FAMILIES,
        referrals: [],
        analytics: [],
        userProfile: PROD_USER_PROFILE,
      });
    } else {
      setStore({
        env: 'test',
        entities: TEST_ENTITIES,
        businesses: TEST_BUSINESSES,
        bookings: TEST_BOOKINGS,
        families: TEST_FAMILIES,
        referrals: [],
        analytics: [],
        userProfile: TEST_USER_PROFILE,
      });
    }
  };

  const scheduleEntitiesCount = entities.filter(
    (e) => !e.isYouthCenter && !e.id.startsWith('yc-') && e.type !== 'rental'
  ).length;
  const homeEntitiesCount = entities.filter(
    (e) => !e.isYouthCenter && !e.id.startsWith('yc-') && e.type === 'rental'
  ).length;

  const navTabs: Array<{
    id: ActiveTab;
    labelHe: string;
    labelEn: string;
    icon: React.ElementType;
    badge?: string | number;
  }> = [
    {
      id: 'explore',
      labelHe: 'לוח אירועים',
      labelEn: 'Schedule',
      icon: Calendar,
      badge: scheduleEntitiesCount,
    },
    {
      id: 'homes',
      labelHe: 'בתים להשכרה',
      labelEn: 'Homes',
      icon: Home,
      badge: homeEntitiesCount,
    },
    {
      id: 'businesses',
      labelHe: 'בעלי עסקים בקהילה',
      labelEn: 'Community Businesses',
      icon: Briefcase,
      badge: businesses.length,
    },
    ...(appEnv === 'test'
      ? [
          {
            id: 'ben' as ActiveTab,
            labelHe: 'הבוט "בן" (WhatsApp)',
            labelEn: '"Ben" WhatsApp Bot',
            icon: Bot,
          },
        ]
      : []),
    {
      id: 'youth_center',
      labelHe: 'מרכז הנוער',
      labelEn: 'Youth Center Goa',
      icon: Users,
      badge: families.reduce((s, f) => s + f.children.length, 0),
    },
    {
      id: 'beit_bina',
      labelHe: 'בית בינ"ה בגואה',
      labelEn: 'Beit BINA Goa',
      icon: Sparkles,
      badge: CORE_BEIT_BINA_EVENTS.length,
    },
    ...((isSuperAdmin || Boolean(authorizedBusinessId))
      ? [
          {
            id: 'events_admin' as ActiveTab,
            labelHe: 'ניהול אירועים',
            labelEn: 'Events Manager',
            icon: CalendarDays,
            badge: isSuperAdmin
              ? entities.length
              : entities.filter((e) => e.businessId === authorizedBusinessId).length,
          },
          ...(isSuperAdmin
            ? [
                {
                  id: 'provider' as ActiveTab,
                  labelHe: 'העלאת אירוע / סדנה',
                  labelEn: 'Provider Studio',
                  icon: PlusCircle,
                },
              ]
            : []),
        ]
      : [
          {
            id: 'events_admin' as ActiveTab,
            labelHe: 'פורטל ספקים',
            labelEn: 'Host Portal',
            icon: KeyRound,
          },
        ]),
    {
      id: 'pricing' as ActiveTab,
      labelHe: 'תמחור ופרסום',
      labelEn: 'Pricing',
      icon: Sparkles,
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'admin' as ActiveTab,
            labelHe: 'אדמין ולידים',
            labelEn: 'Admin & Leads',
            icon: ShieldCheck,
            badge: Math.max(referrals.length, bookings.length),
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink overflow-x-clip w-full max-w-full">
      {/* Clean Modern Header */}
      <header className="bg-plate/95 backdrop-blur-md border-b border-rule sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            {/* Brand Logo & Friendly Subtitle */}
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              aria-label="WADO Home"
              className="flex items-center gap-3 text-start group focus:outline-none"
            >
              <div className="w-10 h-10 rounded-2xl bg-accent text-white font-display font-black text-lg flex items-center justify-center shadow-sm">
                W
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl font-black tracking-tight text-ink group-hover:text-accent transition-colors leading-tight">
                    WADO
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-paper-2 text-accent border border-rule">
                    South Goa
                  </span>
                </div>
                <div className="text-xs text-muted hidden sm:block">
                  {isHe
                    ? 'מה עושים היום · אירועים, עסקים ובתים'
                    : 'What To Do · Events, Local Pros & Stays'}
                </div>
              </div>
            </button>

            {/* Right Controls: Admin Controls (only if signed in) + Language Button */}
            <div className="flex items-center gap-2">
              {isAdminAuthenticated && (
                <>
                  {isSuperAdmin && (
                    <>
                      <div
                        className="inline-flex items-center bg-paper-2 p-1 rounded-full border border-rule"
                        role="group"
                        aria-label="Environment Switcher"
                      >
                        <button
                          type="button"
                          onClick={() => handleSwitchEnvironment('prod')}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                            appEnv === 'prod'
                              ? 'bg-ink text-paper'
                              : 'text-ink-2 hover:text-ink'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>PROD</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwitchEnvironment('test')}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                            appEnv === 'test'
                              ? 'bg-accent text-white'
                              : 'text-ink-2 hover:text-ink'
                          }`}
                        >
                          <FlaskConical className="w-3.5 h-3.5" />
                          <span>TEST</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleResetEnvironment}
                        title={isHe ? 'איפוס נתונים' : 'Reset Data'}
                        className="p-2 rounded-full bg-paper-2 hover:bg-paper-3 text-ink transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={handleAdminSignOut}
                    title={isHe ? 'התנתקות ממצב אדמין' : 'Sign out Admin'}
                    className="p-2 rounded-full bg-paper-2 hover:bg-accent hover:text-white text-ink transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setLang(lang === 'he' ? 'en' : 'he')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-paper-2 hover:bg-paper-3 text-ink font-semibold text-xs transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-accent" />
                <span>{lang === 'he' ? 'English' : 'עברית'}</span>
              </button>
            </div>
          </div>

          {/* Clean Pill Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-ink text-paper shadow-sm'
                      : 'bg-paper text-ink-2 hover:bg-paper-2 hover:text-ink border border-rule'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-amber-300' : 'text-accent'}`} />
                  <span>{isHe ? tab.labelHe : tab.labelEn}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Sandbox Banner when viewing TEST environment (Admin Only) */}
      {isAdminAuthenticated && appEnv === 'test' && (
        <div className="bg-paper-2 border-b border-rule text-ink">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <FlaskConical className="w-4 h-4 text-accent shrink-0" />
              <span>
                {isHe
                  ? 'סביבת TEST (הדגמה ובדיקות למנהל בלבד): הנתונים המוצגים כאן הם דוגמאות להמחשה בלבד.'
                  : 'TEST Environment (Admin Sandbox): Displaying illustrative demo data only.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleSwitchEnvironment('prod')}
              className="font-semibold underline hover:text-accent shrink-0"
            >
              {isHe ? 'חזרה לסביבת PROD (אמת)' : 'Switch to PROD (Live)'}
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-7xl w-full max-w-full min-w-0 mx-auto px-4 md:px-8 py-6 md:py-10">
        {activeTab === 'explore' && (
          <ExploreView
            entities={entities}
            lang={lang}
            appEnv={isSuperAdmin ? appEnv : 'prod'}
            isAdmin={isSuperAdmin}
            mode="schedule"
            userProfile={userProfile}
            onSelectEntity={(ent) => setSelectedEntity(ent)}
            onOpenBenBot={() => setActiveTab('ben')}
            onSwitchToTest={() => handleSwitchEnvironment('test')}
            onGoToProvider={() => setActiveTab('provider')}
            onGoToBusinesses={() => setActiveTab('businesses')}
            onGoToHomes={() => setActiveTab('homes')}
            onNavigateToYouthEvent={(eventId) => {
              setActiveTab('youth_center');
              setInitialYouthEventId(eventId);
            }}
            onNavigateToBeitBinaEvent={(eventId) => {
              setActiveTab('beit_bina');
              setInitialBeitBinaEventId(eventId);
            }}
            onTrackClick={handleTrackClick}
          />
        )}

        {activeTab === 'homes' && (
          <ExploreView
            entities={entities}
            lang={lang}
            appEnv={isSuperAdmin ? appEnv : 'prod'}
            isAdmin={isSuperAdmin}
            mode="homes"
            userProfile={userProfile}
            onSelectEntity={(ent) => setSelectedEntity(ent)}
            onOpenBenBot={() => setActiveTab('ben')}
            onSwitchToTest={() => handleSwitchEnvironment('test')}
            onGoToProvider={() => setActiveTab('provider')}
            onGoToBusinesses={() => setActiveTab('businesses')}
            onGoToHomes={() => setActiveTab('homes')}
            onTrackClick={handleTrackClick}
          />
        )}

        {activeTab === 'businesses' && (
          <BusinessesView
            businesses={businesses}
            entities={entities}
            lang={lang}
            appEnv={isSuperAdmin ? appEnv : 'prod'}
            isAdmin={isSuperAdmin}
            authorizedBusinessId={authorizedBusinessId}
            defaultUserName={userProfile.name}
            defaultUserPhone={userProfile.phone}
            onAddBusiness={handleAddBusiness}
            onUpdateBusiness={handleUpdateBusiness}
            onBookBusinessSlot={handleBookBusinessSlot}
            onTrackReferral={handleTrackReferral}
            onSwitchToTest={() => handleSwitchEnvironment('test')}
            onTrackClick={handleTrackClick}
            onSelectEntity={(ent) => setSelectedEntity(ent)}
            onEditEvent={handleEditEventFromProfile}
            onAddEventForBusiness={handleAddEventForBusiness}
            onOpenBusinessStudio={() => {
              setStudioCreateNew(true);
              setActiveTab('business_studio');
            }}
          />
        )}

        {activeTab === 'business_studio' && (
          <BusinessPageStudioView
            lang={lang}
            businesses={isSuperAdmin ? businesses : businesses.filter((b) => b.id === authorizedBusinessId)}
            entities={isSuperAdmin ? entities : entities.filter((e) => Boolean(authorizedBusinessId && e.businessId === authorizedBusinessId))}
            authorizedBusiness={
              studioCreateNew
                ? null
                : businesses.find((b) => b.id === authorizedBusinessId) || null
            }
            isSuperAdmin={isSuperAdmin}
            initialCreateNew={studioCreateNew}
            onSaveNewBusiness={(newBiz) => {
              handleAddBusiness(newBiz);
              setAuthorizedBusinessId(newBiz.id);
              setAuthorizedBusinessIdState(newBiz.id);
              setPendingAuthBusinessId(null);
              setStudioCreateNew(false);
            }}
            onNewLandingPageCreated={(newBiz) => {
              void dispatchNewLandingPageOpsAlert(newBiz, notificationConfig, appEnv);
            }}
            onUpdateBusiness={handleUpdateBusiness}
            onAddEntity={handleAddEntity}
            onUpdateEntity={handleUpdateEntity}
            onDeleteEntity={handleDeleteEntity}
            onOpenPricing={() => setActiveTab('pricing')}
            onOpenFullEventsManager={() => setActiveTab('events_admin')}
            onBackToBusinesses={() => setActiveTab('businesses')}
          />
        )}

        {activeTab === 'ben' && appEnv === 'test' && isSuperAdmin && (
          <BenBotView
            entities={entities}
            businesses={businesses}
            userProfile={userProfile}
            lang={lang}
            appEnv={appEnv}
            onUpdateProfile={handleUpdateProfile}
            onSelectEntity={(ent) => setSelectedEntity(ent)}
            onNavigateToBusinesses={() => setActiveTab('businesses')}
            onAddEntityFromDM={(newEnt) => {
              handleAddEntity(newEnt);
            }}
          />
        )}

        {activeTab === 'youth_center' && (
          <YouthCenterView
            families={families}
            lang={lang}
            isAdmin={isAdminAuthenticated}
            onRegisterFamily={handleRegisterFamily}
            entities={entities}
            bookings={bookings}
            onAddEntity={handleAddEntity}
            onUpdateEntity={handleUpdateEntity}
            onDeleteEntity={handleDeleteEntity}
            onConfirmBooking={handleConfirmBooking}
            initialEventId={initialYouthEventId}
            onClearInitialEvent={() => setInitialYouthEventId(null)}
          />
        )}

        {activeTab === 'beit_bina' && (
          <BeitBinaView
            lang={lang}
            isAdmin={isSuperAdmin}
            entities={entities}
            bookings={bookings}
            onAddEntity={handleAddEntity}
            onUpdateEntity={handleUpdateEntity}
            onDeleteEntity={handleDeleteEntity}
            onConfirmBooking={handleConfirmBooking}
            initialEventId={initialBeitBinaEventId}
            onClearInitialEvent={() => setInitialBeitBinaEventId(null)}
          />
        )}

        {/* Scoped Business Host Passcode Gate */}
        {!isSuperAdmin &&
          (!authorizedBusinessId ||
            (pendingAuthBusinessId && authorizedBusinessId !== pendingAuthBusinessId)) &&
          (activeTab === 'events_admin' || activeTab === 'provider') && (
            <section className="hallmark-plate p-6 sm:p-10 max-w-lg mx-auto text-center space-y-6 my-8">
              <div className="w-16 h-16 rounded-3xl bg-accent/10 text-accent border border-accent/20 flex items-center justify-center mx-auto shadow-sm">
                <KeyRound className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-2xl font-bold text-ink">
                  {isHe ? 'פורטל ספקים ומארחים — WADO' : 'Host & Provider Portal — WADO'}
                </h2>
                <p className="text-sm text-muted max-w-sm mx-auto leading-relaxed">
                  {isHe
                    ? 'בחרו את העסק שלכם והזינו את קוד האימות (4 הספרות האחרונות של טלפון העסק או קוד העסק) כדי לערוך אך ורק את האירועים שלכם:'
                    : 'Select your business and enter your verification code (last 4 digits of your business phone or your assigned business code) to manage only your own events:'}
                </p>
              </div>

              <form onSubmit={handleProviderPasscodeSubmit} className="space-y-4 max-w-sm mx-auto">
                <div className="space-y-1 text-start">
                  <label className="block text-xs font-semibold text-muted">
                    {isHe ? 'בחירת העסק שלך' : 'Select Your Business'}
                  </label>
                  <select
                    value={pendingAuthBusinessId || businesses[0]?.id || ''}
                    onChange={(e) => {
                      setPendingAuthBusinessId(e.target.value);
                      setProviderPasscodeError('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-rule text-sm font-semibold text-ink focus:outline-none focus:border-accent"
                  >
                    {businesses.map((biz) => (
                      <option key={biz.id} value={biz.id}>
                        {isHe ? biz.businessNameHe : biz.businessNameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void handleBusinessOwnerGoogleSignIn(pendingAuthBusinessId || businesses[0]?.id)}
                  className="w-full py-3 px-4 rounded-xl bg-white border border-rule text-ink font-bold text-sm flex items-center justify-center gap-2 hover:bg-paper-2 transition-colors shadow-sm"
                >
                  <Globe className="w-4 h-4 text-accent" />
                  <span>
                    {isHe ? 'התחברות מהירה עם Google (בעל העסק)' : 'Sign in with Google (Business Owner)'}
                  </span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-rule" />
                  <span className="px-2 text-[11px] uppercase text-muted font-semibold">
                    {isHe ? 'או באמצעות קוד עסק' : 'or with business code'}
                  </span>
                  <div className="flex-grow border-t border-rule" />
                </div>

                <div className="space-y-1 text-start">
                  <label className="block text-xs font-semibold text-muted">
                    {isHe ? 'קוד גישה לעסק' : 'Business Host Code'}
                  </label>
                  <input
                    type="password"
                    autoComplete="off"
                    value={providerPasscodeInput}
                    onChange={(e) => {
                      setProviderPasscodeInput(e.target.value);
                      if (providerPasscodeError) setProviderPasscodeError('');
                    }}
                    placeholder={isHe ? 'הזינו קוד אימות לעסק...' : 'Enter business code...'}
                    className="w-full px-4 py-3 text-center rounded-xl bg-paper border border-rule font-mono font-bold text-lg text-ink focus:outline-none focus:border-accent tracking-wider shadow-inner"
                  />
                </div>

                {providerPasscodeError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-2 justify-center">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{providerPasscodeError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full hallmark-btn-primary py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isHe ? 'כניסה לאירועי העסק שלי' : 'Unlock My Business Events'}</span>
                </button>
              </form>

              <div className="pt-4 border-t border-rule max-w-sm mx-auto space-y-2">
                <p className="text-xs text-muted">
                  {isHe
                    ? 'עדיין לא רשומים ב-WADO או רוצים להקים דף נחיתה חדש לעסק?'
                    : 'New to WADO or want to launch a dedicated Business Landing Page?'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStudioCreateNew(true);
                    setActiveTab('business_studio');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-accent/10 hover:bg-accent/20 border border-accent/30 text-accent font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Store className="w-4 h-4" />
                  <span>
                    {isHe
                      ? 'הקמת דף נחיתה ואירועים לעסק חדש'
                      : 'Create Your Business Landing Page'}
                  </span>
                </button>
              </div>
            </section>
          )}

        {(isSuperAdmin ||
          (Boolean(authorizedBusinessId) &&
            (!pendingAuthBusinessId || pendingAuthBusinessId === authorizedBusinessId))) &&
          activeTab === 'events_admin' && (
            <div className="space-y-4">
              <div className="hallmark-plate p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-accent/25 bg-accent/5">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                  <Store className="w-4 h-4 text-accent shrink-0" />
                  <span className="font-semibold text-ink">
                    {isHe
                      ? 'רוצים לערוך את דף הנחיתה של העסק, המחירון או יומן התורים (Calendly)?'
                      : 'Want to customize your Business Landing Page, services menu, or Calendly slots?'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStudioCreateNew(false);
                    setActiveTab('business_studio');
                  }}
                  className="hallmark-btn-primary !px-4 !py-2 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>{isHe ? 'מעבר ל-Landing Page Studio' : 'Open Landing Page Studio'}</span>
                </button>
              </div>

              <EventsManagerView
              entities={
                isSuperAdmin
                  ? entities
                  : entities.filter(
                      (e) => Boolean(authorizedBusinessId && e.businessId === authorizedBusinessId)
                    )
              }
              lang={lang}
              appEnv={appEnv}
              onAddEntity={handleAddEntity}
              onUpdateEntity={handleUpdateEntity}
              onDeleteEntity={handleDeleteEntity}
              initialEditingEntityId={initialEditEntityId}
              initialNewEntityPreset={initialNewEntityPreset}
              onClearInitialState={() => {
                setInitialEditEntityId(null);
                setInitialNewEntityPreset(null);
              }}
              authorizedBusinessId={authorizedBusinessId}
              authorizedBusiness={businesses.find((b) => b.id === authorizedBusinessId) || null}
              authorizedBusinessName={(() => {
                const matched = businesses.find((b) => b.id === authorizedBusinessId);
                return matched ? (isHe ? matched.businessNameHe : matched.businessNameEn) : undefined;
              })()}
              isSuperAdmin={isSuperAdmin}
              onOpenPricing={() => setActiveTab('pricing')}
              onLockHostSession={() => {
                setAuthorizedBusinessId(null);
                setAuthorizedBusinessIdState(null);
                setPendingAuthBusinessId(null);
              }}
            />
            </div>
          )}

        {isSuperAdmin && activeTab === 'provider' && (
          <ProviderView
            lang={lang}
            onAddEntity={(newEnt) => {
              handleAddEntity(newEnt);
            }}
          />
        )}

        {activeTab === 'pricing' && (
          <PricingView
            lang={lang}
            onNavigateToProvider={() => setActiveTab('events_admin')}
            onOpenBusinessStudio={() => {
              setStudioCreateNew(!authorizedBusinessId);
              setActiveTab('business_studio');
            }}
          />
        )}

        {isSuperAdmin && activeTab === 'admin' && (
          <AdminView
            entities={entities}
            businesses={businesses}
            onUpdateBusiness={handleUpdateBusiness}
            bookings={bookings}
            families={families}
            referrals={referrals}
            analytics={analytics}
            onClearAnalytics={handleClearAnalytics}
            notificationConfig={notificationConfig}
            lang={lang}
            appEnv={appEnv}
            firestoreStatus={firestoreStatus}
            firestoreProjectId={firestoreProjectId}
            onFirebaseConfigChanged={() => setFirebaseEpoch((n) => n + 1)}
            onToggleProviderSync={handleToggleProviderSync}
            onUpdateNotificationConfig={handleUpdateNotificationConfig}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="bg-plate border-t border-rule text-ink-2 py-8 px-4 md:px-8 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-display text-lg font-bold text-ink">WADO</div>
            <p className="text-xs text-muted">
              {isHe
                ? 'קהילת דרום גואה · פטנם, פאלולם, קולום ואגונדה'
                : 'South Goa Community · Patnem, Palolem, Colomb & Agonda'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            {navTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className="hover:text-ink transition-colors"
              >
                {isHe ? t.labelHe : t.labelEn}
              </button>
            ))}

            <span className="text-rule">|</span>

            <button
              type="button"
              onClick={() => setShowTermsModal(true)}
              className="hover:text-ink transition-colors underline"
            >
              {isHe ? 'תקנון והסרת אחריות' : 'Terms & Disclaimer'}
            </button>

            <span className="text-rule">|</span>

            {isAdminAuthenticated ? (
              <span className="inline-flex items-center gap-1.5 text-ink font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-accent" />
                <span>{adminEmail || AUTHORIZED_ADMIN_EMAIL}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAdminAuthError('');
                  setShowAdminLoginModal(true);
                }}
                className="inline-flex items-center gap-1 text-muted hover:text-ink transition-colors"
                title={isHe ? 'כניסת הנהלה בלבד' : 'Admin Sign-In'}
              >
                <Lock className="w-3 h-3" />
                <span>{isHe ? 'ניהול' : 'Admin'}</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Discreet Admin Google Sign-In Modal (Restricted to luzschedu@gmail.com) */}
      {showAdminLoginModal && !isAdminAuthenticated && (
        <div className="fixed inset-0 z-50 bg-ink/70 flex items-center justify-center p-4">
          <div className="hallmark-plate max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-ink text-paper flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-semibold text-ink">
                    {isHe ? 'אימות מנהל מערכת (WADO Admin)' : 'WADO Admin Authentication'}
                  </h3>
                  <p className="text-xs text-muted">
                    {isHe
                      ? 'הגישה לממשק הניהול ולסביבת ה-TEST מוגבלת לחשבון המורשה בלבד'
                      : 'Access to Admin & TEST environment is restricted to the authorized owner'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminLoginModal(false)}
                className="text-xs font-semibold text-muted hover:text-ink px-2 py-1"
              >
                {isHe ? 'סגור' : 'Close'}
              </button>
            </div>

            {adminAuthError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-xs text-red-900 dark:text-red-200 font-medium leading-relaxed rounded-lg space-y-1.5">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="flex-1">{adminAuthError}</div>
                </div>
                {adminAuthError.includes('Firebase Console') && (
                  <div className="pt-1 ps-6">
                    <a
                      href="https://console.firebase.google.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold underline text-red-800 dark:text-red-300 hover:opacity-80"
                    >
                      <span>{isHe ? 'מעבר ישיר ל-Firebase Console' : 'Open Firebase Console'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Google Sign-in */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={adminSigningIn}
                onClick={handleAdminSignIn}
                className="w-full hallmark-btn-ink text-xs sm:text-sm !py-2.5 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-gold" />
                <span>
                  {adminSigningIn
                    ? isHe
                      ? 'מתחבר דרך Google...'
                      : 'Signing in with Google...'
                    : isHe
                    ? 'התחברות עם חשבון Google מורשה'
                    : 'Sign in with Authorized Google Account'}
                </span>
              </button>
              <div className="text-[11px] text-muted text-center">
                {isHe
                  ? 'התחברות מורשית לצוות הניהול דרך Google'
                  : 'Authorized team Google account sign-in'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Booking & Smart Reminder Modal */}
      <BookingModal
        entity={selectedEntity}
        lang={lang}
        defaultUserName={userProfile.name}
        defaultUserPhone={userProfile.phone}
        onClose={() => setSelectedEntity(null)}
        onConfirmBooking={handleConfirmBooking}
        onTrackReferral={handleTrackReferral}
        onTrackClick={handleTrackClick}
      />

      {/* Cookie Consent Banner & Terms / Liability Waiver Modal */}
      <CookieConsentBanner
        lang={lang}
        onOpenTerms={() => setShowTermsModal(true)}
      />
      <TermsDisclaimerModal
        lang={lang}
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />
    </div>
  );
}
export default App;
