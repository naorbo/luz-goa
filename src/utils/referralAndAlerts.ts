import {
  AppEnvironment,
  CommunityBusiness,
  LeadReferralEvent,
  Language,
  LuzEntity,
  NotificationChannelsConfig,
  ReferralActionType,
} from '../types/luz';
import { isGoogleAppsScriptUrl } from './appsScriptTemplate';
import { BRAND } from '../config/brand';

const PLATFORM_SHORT_URL = BRAND.shortHost;

/**
 * Deterministically generates a short, human-readable WADO referral code
 * from providerId + click nonce so native <a href="..."> links and onClick
 * tracking share the exact same #WADO-XXXX code.
 */
export function generateLuzReferralCode(providerId: string, nonce: number): string {
  const now = new Date();
  const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const raw = `${providerId}-${nonce}-${mmdd}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = Math.abs(hash).toString(36).toUpperCase().slice(0, 4).padEnd(4, 'X');
  return `${BRAND.refPrefix}-${mmdd}-${suffix}`;
}

/**
 * Generates a unique instant referral code for form submissions (bookings, RSVPs, rentals).
 */
export function createBookingReferralCode(): string {
  const now = new Date();
  const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${BRAND.refPrefix}-${mmdd}-${rand}`;
}

/**
 * Resolves the best language ('he' or 'en') to address the service provider
 * so Israeli providers get Hebrew and local Indian/international providers get English.
 */
export function resolveProviderContactLang(
  preferred?: Language,
  phone?: string,
  nameHe?: string
): Language {
  if (preferred === 'en' || preferred === 'he') return preferred;
  const cleanPhone = (phone || '').trim();
  if (cleanPhone.startsWith('+972') || cleanPhone.startsWith('05')) return 'he';
  // If non-Israeli phone and name contains no Hebrew characters, default to English
  if (nameHe && !/[\u0590-\u05FF]/.test(nameHe)) return 'en';
  return 'he';
}

export function getActionTypeLabel(action: ReferralActionType, lang: Language): string {
  const map: Record<ReferralActionType, { he: string; en: string }> = {
    whatsapp_click: {
      he: 'פנייה ישירה בוואטסאפ לספק',
      en: 'Direct WhatsApp Inquiry',
    },
    slot_booking: {
      he: 'קביעת תור ביומן הספק',
      en: 'Appointment Slot Booking',
    },
    event_rsvp: {
      he: 'הרשמה לאירוע / חוג',
      en: 'Event / Workshop RSVP',
    },
    rental_booking: {
      he: 'בקשת שריון נכס להשכרה',
      en: 'Property Rental Request',
    },
    website_click: {
      he: 'מעבר לאתר הספק (UTM)',
      en: 'Provider Website Visit',
    },
    whatsapp_group_click: {
      he: 'מעבר לקבוצת הוואטסאפ של הספק',
      en: 'Provider WhatsApp Group Join',
    },
    instagram_click: {
      he: 'מעבר לעמוד האינסטגרם של הספק',
      en: 'Provider Instagram Visit',
    },
    youth_center_signup: {
      he: 'רישום משפחה למרכז הנוער גואה',
      en: 'Youth Center Family Registration',
    },
    beit_bina_signup: {
      he: 'הרשמה לאירוע בבית בינ"ה בגואה',
      en: 'Beit BINA Goa Event Registration',
    },
  };
  return lang === 'he' ? map[action].he : map[action].en;
}

/**
 * Appends LUZ attribution UTM parameters to any external provider website URL
 * so the provider's website/analytics sees they came from LUZ Goa.
 */
export function appendLuzAttributionParams(rawUrl: string, referralCode: string): string {
  try {
    const url = new URL(rawUrl);
    url.searchParams.set('utm_source', BRAND.utmSource);
    url.searchParams.set('utm_medium', BRAND.utmMedium);
    url.searchParams.set('utm_campaign', BRAND.utmCampaign);
    url.searchParams.set('wado_ref', referralCode);
    return url.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Builds a 1-click WhatsApp URL to a CommunityBusiness with unmistakable WADO attribution
 * in the provider's own language ('he' or 'en') + #WADO-XXXX referral tag.
 */
export function buildBusinessWhatsAppReferralUrl(
  biz: CommunityBusiness,
  referralCode: string,
  customerName?: string,
  specificItemName?: string
): string {
  const providerLang = resolveProviderContactLang(
    biz.preferredContactLang,
    biz.phone,
    biz.ownerNameHe
  );
  const digits = biz.phone.replace(/[^0-9]/g, '');
  if (!digits) {
    return biz.whatsappGroupUrl || '';
  }
  const cleanCustomer = customerName?.trim();
  const itemToMention = specificItemName?.trim() || (providerLang === 'en' ? biz.specialtyEn : biz.specialtyHe);

  const text =
    providerLang === 'en'
      ? [
          `Hi ${biz.ownerNameEn}, I reached out to you via *${BRAND.name}* (${BRAND.meaningEn} · ${BRAND.hubNameEn} — ${PLATFORM_SHORT_URL}).`,
          `I would love to get details / book regarding: *${itemToMention}*.`,
          cleanCustomer ? `My name: ${cleanCustomer}` : '',
          `(${BRAND.name} Referral: #${referralCode})`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `היי ${biz.ownerNameHe}, הגעתי אליך דרך *${BRAND.name}* (${BRAND.hubNameHe} — ${PLATFORM_SHORT_URL}).`,
          `אשמח לפרטים / לתיאום לגבי: *${itemToMention}*.`,
          cleanCustomer ? `השם שלי: ${cleanCustomer}` : '',
          `(מזהה הפניה מ-${BRAND.name}: #${referralCode})`,
        ]
          .filter(Boolean)
          .join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Builds a WhatsApp confirmation URL after a user books a specific slot with a CommunityBusiness.
 */
export function buildBusinessBookingConfirmationWaUrl(
  biz: CommunityBusiness,
  params: {
    referralCode: string;
    serviceNameHe: string;
    serviceNameEn: string;
    selectedDate: string;
    selectedSlot: string;
    customerName: string;
    customerPhone: string;
  }
): string {
  const providerLang = resolveProviderContactLang(
    biz.preferredContactLang,
    biz.phone,
    biz.ownerNameHe
  );
  const digits = biz.phone.replace(/[^0-9]/g, '');
  if (!digits) {
    return biz.whatsappGroupUrl || '';
  }

  const text =
    providerLang === 'en'
      ? [
          `Hi ${biz.ownerNameEn}, I just booked an appointment with you via *${BRAND.name}* (${BRAND.hubNameEn} — ${PLATFORM_SHORT_URL})!`,
          `• Service: ${params.serviceNameEn}`,
          `• Date & Time: ${params.selectedDate} at ${params.selectedSlot}`,
          `• Client: ${params.customerName} (${params.customerPhone})`,
          `• ${BRAND.name} Booking Ref: #${params.referralCode}`,
          `Looking forward to your confirmation!`,
        ].join('\n')
      : [
          `היי ${biz.ownerNameHe}, שריינתי אצלך תור עכשיו דרך *${BRAND.name}* (${BRAND.hubNameHe} — ${PLATFORM_SHORT_URL})!`,
          `• שירות מבוקש: ${params.serviceNameHe}`,
          `• תאריך ושעה: ${params.selectedDate} בשעה ${params.selectedSlot}`,
          `• שם וטלפון: ${params.customerName} (${params.customerPhone})`,
          `• מזהה הזמנה ב-${BRAND.name}: #${params.referralCode}`,
          `אשמח לאישורך!`,
        ].join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Guard against group admin / platform admin phone numbers being accidentally attached
 * as a fallback when an event post in a WhatsApp group does not include the publisher's phone.
 */
export function isGroupAdminFallbackPhone(
  phone: string | undefined | null,
  entity?: Pick<LuzEntity, 'id' | 'hostName' | 'hostNameEn' | 'titleHe' | 'titleEn' | 'isYouthCenter'>
): boolean {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  if (!digits) return true;

  // South Goa WhatsApp group admin (Chabad House Goa: +972-50-767-1341)
  // Valid ONLY when the listing is actually Chabad House Goa
  if (digits.endsWith('507671341')) {
    if (!entity) return true;
    const combined = `${entity.id} ${entity.hostName} ${entity.hostNameEn || ''} ${entity.titleHe} ${entity.titleEn}`.toLowerCase();
    const isChabadListing = combined.includes('chabad') || combined.includes('חב"ד') || combined.includes('חבד');
    return !isChabadListing;
  }

  return false;
}

/**
 * Returns true ONLY if the entity has a verified direct phone number of the event publisher
 * (at least 8 digits and not an unverified group-admin fallback).
 */
export function hasValidPublisherPhone(
  entity: Pick<LuzEntity, 'id' | 'hostPhone' | 'hostName' | 'hostNameEn' | 'titleHe' | 'titleEn' | 'isYouthCenter'>
): boolean {
  const digits = (entity.hostPhone || '').replace(/[^0-9]/g, '');
  if (digits.length < 8) return false;
  if (isGroupAdminFallbackPhone(entity.hostPhone, entity)) return false;
  return true;
}

/**
 * Builds a WhatsApp URL to an Event / Workshop / Service / Property Rental host
 * with unmistakable LUZ Goa attribution.
 * If the event has no direct publisher phone, falls back safely to its WhatsApp group or website
 * and NEVER sends messages to group admins.
 */
export function buildEntityWhatsAppReferralUrl(
  entity: LuzEntity,
  referralCode: string,
  mode: 'direct' | 'booked',
  details?: {
    customerName?: string;
    customerPhone?: string;
    scheduleSummary?: string;
    participantsCount?: number;
  }
): string {
  if (!hasValidPublisherPhone(entity)) {
    if (entity.whatsappGroupUrl) return entity.whatsappGroupUrl;
    if (entity.websiteUrl) return appendLuzAttributionParams(entity.websiteUrl, referralCode);
    return '#';
  }

  const providerLang = resolveProviderContactLang(
    entity.preferredContactLang,
    entity.hostPhone,
    entity.hostName
  );
  const digits = entity.hostPhone.replace(/[^0-9]/g, '');

  if (mode === 'direct') {
    const text =
      providerLang === 'en'
        ? [
            `Hi, I found "${entity.titleEn}" on *${BRAND.name}* (${BRAND.meaningEn} · ${BRAND.hubNameEn} — ${PLATFORM_SHORT_URL}) and would love more details.`,
            details?.customerName ? `My name: ${details.customerName}` : '',
            `(${BRAND.name} Referral: #${referralCode})`,
          ]
            .filter(Boolean)
            .join('\n')
        : [
            `היי ${entity.hostName}, הגעתי דרך *${BRAND.name}* (${BRAND.hubNameHe} — ${PLATFORM_SHORT_URL}) לגבי *"${entity.titleHe}"* ואשמח לפרטים.`,
            details?.customerName ? `השם שלי: ${details.customerName}` : '',
            `(מזהה הפניה מ-${BRAND.name}: #${referralCode})`,
          ]
            .filter(Boolean)
            .join('\n');

    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  const text =
    providerLang === 'en'
      ? [
          `Hi, I just registered / requested a booking via *${BRAND.name}* (${BRAND.hubNameEn} — ${PLATFORM_SHORT_URL})!`,
          `• Listing: ${entity.titleEn}`,
          details?.scheduleSummary ? `• Dates / Time: ${details.scheduleSummary}` : '',
          details?.customerName
            ? `• Name: ${details.customerName} (${details.customerPhone || ''})`
            : '',
          details?.participantsCount ? `• Guests / Participants: ${details.participantsCount}` : '',
          `• ${BRAND.name} Booking Ref: #${referralCode}`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `היי ${entity.hostName}, נרשמתי / שלחתי בקשת שריון עכשיו דרך *${BRAND.name}* (${BRAND.hubNameHe} — ${PLATFORM_SHORT_URL})!`,
          `• פעילות / נכס: ${entity.titleHe}`,
          details?.scheduleSummary ? `• מועד: ${details.scheduleSummary}` : '',
          details?.customerName
            ? `• שם וטלפון: ${details.customerName} (${details.customerPhone || ''})`
            : '',
          details?.participantsCount ? `• מספר משתתפים: ${details.participantsCount}` : '',
          `• מזהה הזמנה ב-${BRAND.name}: #${referralCode}`,
        ]
          .filter(Boolean)
          .join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function formatAlertSummaryHe(event: LeadReferralEvent): string {
  const localTime = new Date(event.createdAt).toLocaleString('he-IL', {
    dateStyle: 'short',
    timeStyle: 'medium',
  });
  const actionHe = getActionTypeLabel(event.actionType, 'he');
  const customerStr = event.customerName
    ? `${event.customerName}${event.customerPhone ? ` (${event.customerPhone})` : ''}`
    : 'מבקר/ת באתר (לחיצה ישירה)';

  return [
    `🔔 פנייה חדשה לספק מתוך ${BRAND.name} (${BRAND.hubNameHe})!`,
    `• מזהה הפניה: #${event.referralCode}`,
    `• פעולה: ${actionHe}`,
    `• ספק / שירות: ${event.providerNameHe} (${event.ownerOrHostName})`,
    `• קטגוריה ואזור: ${event.providerCategoryOrType} | ${event.area}`,
    `• טלפון ספק: ${event.providerPhone}`,
    `• פרטי פונה: ${customerStr}`,
    event.serviceOrDateSummary ? `• פירוט שירות/מועד: ${event.serviceOrDateSummary}` : '',
    `• סביבה: ${event.environment.toUpperCase()} | זמן: ${localTime}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export interface ChannelDispatchResult {
  channel: 'webhook' | 'telegram' | 'email';
  ok: boolean;
  detail: string;
}

/**
 * Dispatches real-time lead notifications to all configured channels:
 * 1. Webhook (Make.com / n8n / Shai's "Ben" WhatsApp Bot)
 * 2. Telegram Bot API
 * 3. Email (FormSubmit AJAX or Web3Forms)
 *
 * Uses `keepalive: true` so requests complete reliably even when the browser
 * simultaneously opens WhatsApp (`wa.me`) in a new tab/app.
 */
export async function dispatchLeadReferralAlerts(
  event: LeadReferralEvent,
  config: NotificationChannelsConfig,
  options?: { forceSend?: boolean; lang?: Language }
): Promise<ChannelDispatchResult[]> {
  if (event.environment === 'test' && !config.sendRealAlertsInTestEnv && !options?.forceSend) {
    return [];
  }

  const isHe = options?.lang === 'he';
  const results: ChannelDispatchResult[] = [];
  const formattedAlertHe = formatAlertSummaryHe(event);
  const actionLabelHe = getActionTypeLabel(event.actionType, 'he');
  const actionLabelEn = getActionTypeLabel(event.actionType, 'en');
  const localTime = new Date(event.createdAt).toLocaleString(isHe ? 'he-IL' : 'en-US');

  const tasks: Promise<void>[] = [];

  const normalizedRefCode = (event.referralCode || '')
    .replace(/^#/, '')
    .replace(/^LUZ-/i, `${BRAND.refPrefix}-`);
  const cleanProviderDigits = (event.providerPhone || '').replace(/[^0-9]/g, '');
  const sanitizedProviderPhone =
    cleanProviderDigits.length >= 8 ? event.providerPhone : '';

  const isBookingAction =
    event.actionType === 'slot_booking' ||
    event.actionType === 'event_rsvp' ||
    event.actionType === 'rental_booking';

  const isProviderOnboarded = Boolean(event.providerOnboarded);

  const providerWaNote = sanitizedProviderPhone
    ? isProviderOnboarded
      ? `✅ Onboarded Partner WhatsApp: ${sanitizedProviderPhone}`
      : `📱 Provider WhatsApp: ${sanitizedProviderPhone} (Pre-onboarding — manual coordination)`
    : `⚠️ אין לספק וואטסאפ רשמי במערכת (No official WhatsApp on file)`;

  const baseSummary = event.serviceOrDateSummary || '';
  const summaryWithProviderStatus = isBookingAction
    ? [baseSummary, providerWaNote].filter(Boolean).join('\n')
    : baseSummary;

  const webhookPayload = {
    event: 'luz.provider_referral',
    referralCode: normalizedRefCode,
    environment: event.environment,
    createdAt: event.createdAt,
    timestampLocal: localTime,
    actionType: event.actionType,
    actionLabelEn,
    actionLabelHe,
    provider: {
      id: event.providerId,
      nameHe: event.providerNameHe,
      nameEn: event.providerNameEn,
      ownerOrHost: event.ownerOrHostName,
      // Only expose direct provider phone to the bot if the provider has completed onboarding
      phone: isProviderOnboarded ? sanitizedProviderPhone : '',
      displayPhone: sanitizedProviderPhone,
      onboarded: isProviderOnboarded,
      categoryOrType: event.providerCategoryOrType,
      area: event.area,
      contactLang: event.providerContactLang,
    },
    customer: {
      name: event.customerName || (isHe ? 'אורח/ת בקהילה' : 'Community Visitor'),
      phone: event.customerPhone || '',
    },
    serviceOrDateSummary: summaryWithProviderStatus,
    formattedAlertHe,
  };

  // 1. Webhook / Google Apps Script Web App (Sheets + Gmail + Telegram + Bot "Ben")
  if (config.enableWebhook && config.webhookUrl.trim()) {
    const webhookUrl = config.webhookUrl.trim();
    const isAppsScript = isGoogleAppsScriptUrl(webhookUrl);

    tasks.push(
      (async () => {
        // Google Apps Script rejects CORS OPTIONS preflight if Content-Type is application/json,
        // so send text/plain;charset=utf-8 immediately on the first shot (still parsed via JSON.parse(e.postData.contents)).
        const contentType = isAppsScript
          ? 'text/plain;charset=utf-8'
          : 'application/json';

        try {
          const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': contentType },
            body: JSON.stringify(webhookPayload),
            redirect: 'follow',
            keepalive: true,
          });

          if (isAppsScript) {
            const gasJson = await res.json().catch(() => null);
            const ok = res.ok && gasJson?.ok !== false;
            results.push({
              channel: 'webhook',
              ok,
              detail: ok
                ? isHe
                  ? 'נשלח ל-Google Apps Script — נרשם ב-Google Sheets ונשלח מייל מ-luzschedu@gmail.com!'
                  : 'Dispatched to Google Apps Script — recorded in Google Sheets & alert email sent via luzschedu@gmail.com!'
                : isHe
                ? `שגיאת Apps Script: ${gasJson?.error || `HTTP ${res.status}`}`
                : `Apps Script error: ${gasJson?.error || `HTTP ${res.status}`}`,
            });
            return;
          }

          results.push({
            channel: 'webhook',
            ok: res.ok,
            detail: res.ok
              ? isHe
                ? `נשלח ל-Webhook (HTTP ${res.status})`
                : `Dispatched to Webhook (HTTP ${res.status})`
              : isHe
              ? `שגיאת HTTP ${res.status}`
              : `HTTP Error ${res.status}`,
          });
        } catch {
          // Fallback to CORS-opaque simple request if browser blocks reading cross-origin redirect
          try {
            await fetch(webhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify(webhookPayload),
              mode: 'no-cors',
              keepalive: true,
            });
            results.push({
              channel: 'webhook',
              ok: true,
              detail: isAppsScript
                ? isHe
                  ? 'נשלח ל-Google Apps Script (Google Sheets + Gmail via luzschedu@gmail.com)'
                  : 'Dispatched to Google Apps Script (Google Sheets + Gmail via luzschedu@gmail.com)'
                : isHe
                ? 'נשלח ל-Webhook (מצב no-cors)'
                : 'Dispatched to Webhook (no-cors mode)',
            });
          } catch (err2) {
            results.push({
              channel: 'webhook',
              ok: false,
              detail: isHe
                ? `כשל בשליחה ל-Webhook: ${err2 instanceof Error ? err2.message : 'שגיאת רשת'}`
                : `Webhook dispatch failed: ${err2 instanceof Error ? err2.message : 'Network error'}`,
            });
          }
        }
      })()
    );
  }

  // 1b. Direct Cloud WhatsApp Bot Webhook (Wado Daemon on Render - 24/7 Operations & Partner Alert)
  if (isBookingAction) {
    const renderBotUrl = 'https://wado-tcpf.onrender.com/webhook/booking';
    tasks.push(
      (async () => {
        try {
          await fetch(renderBotUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(webhookPayload),
            keepalive: true,
          });
        } catch (err) {
          console.warn('[Wado Bot Direct Push] Non-fatal client fallback dispatch:', err);
        }
      })()
    );
  }

  // 2. Telegram Bot Instant Push
  if (
    config.enableTelegram &&
    config.telegramBotToken.trim() &&
    config.telegramChatId.trim()
  ) {
    const token = config.telegramBotToken.trim();
    const chatId = config.telegramChatId.trim();
    tasks.push(
      (async () => {
        try {
          const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              text: formattedAlertHe,
            }),
            keepalive: true,
          });
          const tgData = await tgRes.json().catch(() => ({}));
          results.push({
            channel: 'telegram',
            ok: tgRes.ok && tgData?.ok !== false,
            detail:
              tgRes.ok && tgData?.ok !== false
                ? isHe
                  ? 'נשלחה הודעה מיידית לטלגרם!'
                  : 'Instant alert sent to Telegram!'
                : isHe
                ? `שגיאת טלגרם: ${tgData?.description || tgRes.status}`
                : `Telegram error: ${tgData?.description || tgRes.status}`,
          });
        } catch (err) {
          results.push({
            channel: 'telegram',
            ok: false,
            detail: isHe
              ? `שגיאת רשת מול טלגרם: ${err instanceof Error ? err.message : 'Network error'}`
              : `Telegram network error: ${err instanceof Error ? err.message : 'Network error'}`,
          });
        }
      })()
    );
  }

  // 3. Email Notification (Web3Forms or FormSubmit AJAX)
  if (config.enableEmail && config.adminEmail.trim()) {
    const email = config.adminEmail.trim();
    const subject = isHe
      ? `פנייה חדשה מ-WADO: ${event.providerNameHe} [#${event.referralCode}]`
      : `New WADO Lead: ${event.providerNameEn || event.providerNameHe} [#${event.referralCode}]`;

    tasks.push(
      (async () => {
        try {
          if (config.web3formsAccessKey?.trim()) {
            const w3Res = await fetch('https://api.web3forms.com/submit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({
                access_key: config.web3formsAccessKey.trim(),
                subject,
                from_name: 'WADO Platform',
                referral_code: event.referralCode,
                action: actionLabelHe,
                provider: `${event.providerNameHe} (${event.ownerOrHostName})`,
                provider_phone: event.providerPhone,
                area: event.area,
                customer_name: event.customerName || (isHe ? 'אורח/ת באתר' : 'Community Visitor'),
                customer_phone: event.customerPhone || (isHe ? 'לחיצה ישירה' : 'Direct click'),
                details: event.serviceOrDateSummary || '—',
                environment: event.environment.toUpperCase(),
                time: localTime,
              }),
              keepalive: true,
            });
            results.push({
              channel: 'email',
              ok: w3Res.ok,
              detail: w3Res.ok
                ? isHe
                  ? `נשלח מייל ל-${email} (Web3Forms)`
                  : `Email sent to ${email} (Web3Forms)`
                : isHe
                ? `שגיאה ${w3Res.status}`
                : `Error ${w3Res.status}`,
            });
            return;
          }

          const fsRes = await fetch(
            `https://formsubmit.co/ajax/${encodeURIComponent(email)}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              body: JSON.stringify({
                _subject: subject,
                _template: 'table',
                _captcha: 'false',
                מזהה_הפניה_WADO: `#${event.referralCode}`,
                סוג_פעולה: actionLabelHe,
                ספק_או_פעילות: `${event.providerNameHe} (${event.ownerOrHostName})`,
                קטגוריה_ואזור: `${event.providerCategoryOrType} | ${event.area}`,
                טלפון_ספק: event.providerPhone,
                שם_הפונה: event.customerName || (isHe ? 'מבקר/ת באתר (לחיצה ישירה)' : 'Site Visitor (Direct click)'),
                טלפון_הפונה: event.customerPhone || '—',
                פירוט_שירות_או_תור: event.serviceOrDateSummary || '—',
                סביבה: event.environment.toUpperCase(),
                זמן_פנייה: localTime,
              }),
              keepalive: true,
            }
          );
          const fsJson = await fsRes.json().catch(() => ({}));
          const rawMsg = String(fsJson?.message || '');
          const needsActivation = /activation|activate|confirm/i.test(rawMsg);
          results.push({
            channel: 'email',
            ok: fsRes.ok,
            detail: needsActivation
              ? isHe
                ? `נשלח מייל הפעלה חד-פעמי ל-${email} — אשר אותו בתיבת הדואר ("Activate Form") כדי לקבל את כל ההתראות הבאות אוטומטית!`
                : `One-time activation email sent to ${email} — please click "Activate Form" in your inbox to enable automated delivery!`
              : fsRes.ok
              ? isHe
                ? `נשלחה התראת אימייל אל ${email}`
                : `Email alert dispatched to ${email}`
              : rawMsg || (isHe ? `שגיאת אימייל (${fsRes.status})` : `Email error (${fsRes.status})`),
          });
        } catch (err) {
          results.push({
            channel: 'email',
            ok: false,
            detail: isHe
              ? `שגיאה בשליחת אימייל: ${err instanceof Error ? err.message : 'Network error'}`
              : `Email dispatch error: ${err instanceof Error ? err.message : 'Network error'}`,
          });
        }
      })()
    );
  }

  await Promise.allSettled(tasks);
  return results;
}

export async function sendTestAlertAllChannels(
  config: NotificationChannelsConfig,
  env: AppEnvironment,
  lang: Language = 'en'
): Promise<ChannelDispatchResult[]> {
  const isHe = lang === 'he';
  const testEvent: LeadReferralEvent = {
    id: `ref-test-${Date.now()}`,
    referralCode: `${BRAND.refPrefix}-TEST-001`,
    environment: env,
    actionType: 'whatsapp_click',
    providerId: 'test-ping',
    providerNameHe: 'בדיקת מערכת התראות WADO גואה',
    providerNameEn: 'WADO Goa Notification Test',
    ownerOrHostName: isHe ? 'נאור (בדיקה)' : 'Naor (Test)',
    providerPhone: '',
    providerCategoryOrType: isHe ? 'בדיקת חיבור ערוצים' : 'Channel Connection Test',
    area: 'Colomb',
    providerContactLang: isHe ? 'he' : 'en',
    customerName: isHe ? 'בדיקת אדמין' : 'Admin Alert Test',
    customerPhone: '+972-50-000-0000',
    serviceOrDateSummary: isHe
      ? 'בדיקת תקינות שליחת התראות בזמן אמת (Google Sheets CRM, Gmail, Telegram)'
      : 'Real-time multi-channel lead alert verification (Google Sheets CRM, Gmail, Telegram)',
    channelsDispatched: [],
    createdAt: new Date().toISOString(),
  };

  return dispatchLeadReferralAlerts(testEvent, config, { forceSend: true, lang });
}

/**
 * Dispatches an instant alert to WADO Operations (WhatsApp Ops group via Render daemon,
 * plus configured GAS webhook / Telegram) whenever a new Business Landing Page is created.
 */
export async function dispatchNewLandingPageOpsAlert(
  business: CommunityBusiness,
  config: NotificationChannelsConfig,
  env: AppEnvironment = 'prod'
): Promise<void> {
  if (env === 'test' && !config.sendRealAlertsInTestEnv) {
    return;
  }

  const landingPageUrl = `${BRAND.canonicalUrl}/?tab=businesses&biz=${encodeURIComponent(
    business.id
  )}`;

  const payload = {
    type: 'landing_page_created',
    actionType: 'landing_page_created',
    id: `lp-${business.id}`,
    referralCode: `LP-${business.id.slice(-8).toUpperCase()}`,
    environment: env,
    timestamp: new Date().toISOString(),
    landingPageUrl,
    business: {
      id: business.id,
      businessNameHe: business.businessNameHe,
      businessNameEn: business.businessNameEn,
      ownerNameHe: business.ownerNameHe,
      ownerNameEn: business.ownerNameEn,
      ownerEmail: business.ownerEmail || '',
      phone: business.phone,
      category: business.category,
      area: business.area,
      setupFeePaid: Boolean(business.setupFeePaid || business.isFoundingPartner),
      planTier: business.planTier || 'free',
    },
    provider: {
      id: business.id,
      nameHe: business.businessNameHe,
      nameEn: business.businessNameEn,
      ownerOrHost: business.ownerNameEn || business.ownerNameHe,
      phone: business.phone,
      category: business.category,
      onboarded: true,
    },
    serviceOrDateSummary: `New Business Landing Page: ${business.businessNameEn || business.businessNameHe} (${business.area}) · ${landingPageUrl}`,
  };

  const renderBotUrl = 'https://wado-tcpf.onrender.com/webhook/booking';
  const tasks: Promise<unknown>[] = [
    fetch(renderBotUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch((err) => {
      console.warn('[Wado Ops Landing Page Push] Render daemon dispatch warning:', err);
    }),
  ];

  if (config.enableWebhook && config.webhookUrl.trim()) {
    const webhookUrl = config.webhookUrl.trim();
    tasks.push(
      fetch(webhookUrl, {
        method: 'POST',
        mode: isGoogleAppsScriptUrl(webhookUrl) ? 'no-cors' : 'cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {})
    );
  }

  if (
    config.enableTelegram &&
    config.telegramBotToken.trim() &&
    config.telegramChatId.trim()
  ) {
    const text = [
      `🚀 דף נחיתה עסקי חדש הוקם ב-WADO!`,
      `🏢 עסק: ${business.businessNameHe} / ${business.businessNameEn}`,
      `👤 בעלים: ${business.ownerNameHe} (${business.phone})`,
      `📍 אזור: ${business.area} | קטגוריה: ${business.category}`,
      `🔗 קישור לדף: ${landingPageUrl}`,
    ].join('\n');
    tasks.push(
      fetch(`https://api.telegram.org/bot${config.telegramBotToken.trim()}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: config.telegramChatId.trim(),
          text,
        }),
        keepalive: true,
      }).catch(() => {})
    );
  }

  await Promise.allSettled(tasks);
}
