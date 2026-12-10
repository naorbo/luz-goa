/**
 * ============================================================================
 * LUZ Goa / WADO — Community WhatsApp Ingestion Daemon & Operations Router
 * Runs 24/7 on local PC or any Cloud Server (Render / Koyeb / Fly / VPS).
 *
 * Capabilities:
 * 1. Persistent WhatsApp connection listening to 6 South Goa community groups.
 * 2. Automatic categorization (Housing, Rides, Events, Kids, Buy/Sell, Chat).
 * 3. Unified Operations Routing across 3 dedicated WADO WhatsApp groups:
 *    - Wado | Booking & Signups (Live bookings, RSVPs, signups & #WADO-XXXX)
 *    - Wado | Reply radar (High-intent queries + ready-to-copy wado.world replies)
 *    - Wado | Discovry & Moderation Queue (New supply/events for Quality Gate)
 * 4. Atomic local SQLite storage + daily JSONL logs + Google Sheets sync.
 * 5. Built-in HTTP Server (Health check, Live Web Dashboard & Booking Webhooks).
 *
 * STRICT GUARDRAILS:
 * - Zero unsolicited messages to external community groups (Human-in-the-loop)
 * - Strict Pre-Onboarding Guard for providers (no auto-WA before onboarded)
 * - Strict Quiet Hours Lock (22:00-08:00 Asia/Kolkata IST) on all outgoing alerts
 * - Strict exclusion of Youth center parents (120363430775078450@g.us) & internal ops groups
 * - Strict exclusion of all private 1-on-1 chats
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const PORT = parseInt(process.env.PORT || '8080', 10);
const startTime = Date.now();
let totalMessagesCaptured = 0;
let radarHitsCount = 0;
let discoveryHitsCount = 0;
let bookingsDispatchedCount = 0;
let hamalItemsCapturedCount = 0;
let hamalRepliesSentCount = 0;
let connectionStatus = 'initializing';
let resolvedWaVersionStr = null;
let activeUser = null;
let activeSock = null;

// ============================================================================
// EMERGENCY HAMAL MODE: Pause all WADO promo/vendor/event alerts
// Set WADO_ALERTS_PAUSED=false in env to resume normal WADO alerts later.
// ============================================================================
const WADO_ALERTS_PAUSED = process.env.WADO_ALERTS_PAUSED !== 'false';

// Emergency Support Groups ("מערך תמיכה גללי מילר-להב" + "חמל להב-מילר")
const hamalSupportGroups = new Map(); // jid -> subject
if (process.env.HAMAL_SUPPORT_GROUP_JID) {
  for (const jid of String(process.env.HAMAL_SUPPORT_GROUP_JID).split(',').map((s) => s.trim()).filter(Boolean)) {
    hamalSupportGroups.set(jid, 'קבוצת חמ"ל מוגדרת');
  }
}
const checkedGroupSubjects = new Map();
const hamalMemoryItems = [];

// Strict Anti-Spam Rate Limiting (prevents flooding even if bot is tagged repeatedly)
const lastGroupReplyAt = new Map(); // groupJid -> timestamp ms
const lastUserReplyAt = new Map();  // `${groupJid}:${senderPhone}` -> timestamp ms
const PUBLIC_SUPPORT_GROUP_COOLDOWN_MS = 1 * 60 * 1000;  // 1 min between replies in public support group
const PUBLIC_SUPPORT_USER_COOLDOWN_MS = 3 * 60 * 1000;   // 3 min per user in public support group
const INTERNAL_HAMAL_GROUP_COOLDOWN_MS = 8 * 1000;       // 8 sec in internal "חמל להב-מילר"

function isInternalHamalGroupName(name) {
  return /חמ"?ל|בדיקה|בדיקות|test/i.test(String(name || ''));
}

function isTestGroupName(name) {
  return /בדיקה|בדיקות|test/i.test(String(name || ''));
}

// Live Hamal Google Sheets API (for @bot משימות / משימה / סטטוס)
const HAMAL_SHEETS_API_URL =
  process.env.HAMAL_SHEETS_API_URL ||
  'https://script.google.com/macros/s/AKfycbzzPtmUsI1vEowD4EKaw_rzlLekOPR1aOWTgOwYbqtFVyhdV-YbMMJzgsvZpK2ksTE/exec';
const HAMAL_ADMIN_KEY = process.env.HAMAL_ADMIN_KEY || 'goa2026';

// Gemini AI for semantic logistics filtering + concrete ride/equipment matching
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

// Authorized WADO Operational WhatsApp Groups
const WADO_BOOKINGS_GROUP_JID =
  process.env.WADO_BOOKINGS_GROUP_JID || '120363433275918881@g.us'; // Wado | Booking & Signups
const WADO_REPLY_RADAR_GROUP_JID =
  process.env.WADO_REPLY_RADAR_GROUP_JID || '120363412273000041@g.us'; // Wado | Reply radar
const WADO_DISCOVERY_GROUP_JID =
  process.env.WADO_DISCOVERY_GROUP_JID || '120363431950289014@g.us'; // Wado | Discovry & Moderation Queue
const WADO_OPERATIONS_GROUP_JID =
  process.env.WADO_OPERATIONS_GROUP_JID || '120363433315035290@g.us'; // Legacy Wado - operations

// Pending alerts queued during quiet hours (22:00-08:00 IST) or reconnect
const pendingGroupAlerts = [];
const MAX_PENDING_ALERTS = 200;
const processedBookingRefs = new Set();
const processedRadarMsgIds = new Set();
const processedDiscoveryFingerprints = new Set();

// Discovery & Moderation Batching Queue (Throttles WhatsApp alerts while Sheets records 100% of messages)
const pendingDiscoveryQueue = [];
const DISCOVERY_BATCH_MAX_ITEMS = parseInt(process.env.DISCOVERY_BATCH_MAX_ITEMS || '4', 10);
const DISCOVERY_BATCH_MAX_WAIT_MS =
  parseInt(process.env.DISCOVERY_BATCH_MAX_WAIT_MINUTES || '120', 10) * 60 * 1000; // 2 hours default
let lastDiscoveryFlushTime = Date.now();
let lastDiscoveryScheduledSlot = '';

const GAS_WEBHOOK_URL =
  process.env.LUZ_GAS_WEBHOOK_URL ||
  'https://script.google.com/macros/s/AKfycbwGwt1q-aWG9CWNrCqDNBx2NG3w_cKQhNFTTxJ2XmIlHGNIh_aK2xM6jDIjq9Yj2LGp/exec';

function getCurrentHourIST() {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  return parseInt(hourStr, 10);
}

function isQuietHoursIST() {
  const hour = getCurrentHourIST();
  return hour >= 22 || hour < 8;
}

async function logWhatsappOutgoingToSheets(entry) {
  if (!GAS_WEBHOOK_URL) return;
  try {
    await fetch(GAS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        event: 'luz.whatsapp_outgoing',
        source: entry.source || 'wado_bot',
        targetType: entry.targetType || 'group',
        recipientName: entry.recipientName || '',
        recipientJidOrPhone: entry.recipientJidOrPhone || '',
        messageBody: entry.messageBody || '',
        referralCode: entry.referralCode || '',
        status: entry.status || 'sent',
        messageId: entry.messageId || '',
      }),
    });
  } catch (err) {
    console.warn('[Sheets WA Log] Failed to log outgoing WA message:', err.message);
  }
}

async function sendOrQueueGroupAlert({ groupJid, recipientName, messages, referralCode = '' }) {
  const msgList = Array.isArray(messages) ? messages.filter(Boolean) : [messages].filter(Boolean);
  if (msgList.length === 0) return { ok: false, error: 'empty_message' };

  if (!activeSock || connectionStatus !== 'connected' || isQuietHoursIST()) {
    if (pendingGroupAlerts.length < MAX_PENDING_ALERTS) {
      pendingGroupAlerts.push({ groupJid, recipientName, messages: msgList, referralCode });
    }
    return {
      ok: true,
      queued: true,
      reason: isQuietHoursIST() ? 'quiet_hours_ist' : 'socket_not_ready',
    };
  }

  let sentCount = 0;
  for (const text of msgList) {
    try {
      const sent = await activeSock.sendMessage(groupJid, { text });
      sentCount++;
      console.log(`[Wado Bot] Sent alert to ${recipientName} (${groupJid})`);
      void logWhatsappOutgoingToSheets({
        source: 'wado_bot',
        targetType: 'group',
        recipientName,
        recipientJidOrPhone: groupJid,
        messageBody: text,
        referralCode,
        status: 'sent',
        messageId: sent?.key?.id || '',
      });
      if (msgList.length > 1) {
        await new Promise((r) => setTimeout(r, 400));
      }
    } catch (err) {
      console.error(`[Wado Bot] Failed to send to ${recipientName} (${groupJid}):`, err.message);
    }
  }

  return { ok: sentCount > 0, sent: sentCount > 0, sentCount };
}

function toWhatsAppJid(rawPhone) {
  if (!rawPhone) return null;
  let digits = String(rawPhone).replace(/[^\d]/g, '');
  if (!digits || digits.length < 8) return null;
  if (digits.includes('0000000') || digits.includes('1234567')) return null;
  // Convert Israeli local 05x -> 9725x
  if (digits.startsWith('05') && digits.length === 10) {
    digits = '972' + digits.slice(1);
  }
  // Convert Indian local 10-digit mobile -> 91...
  if (/^[6-9]\d{9}$/.test(digits)) {
    digits = '91' + digits;
  }
  return `${digits}@s.whatsapp.net`;
}

async function dispatchWadoBookingAlert(payload) {
  if (WADO_ALERTS_PAUSED) {
    console.log('[Wado Bot] WADO alerts paused (Emergency Hamal mode) — skipping booking/vendor alert.');
    return { ok: true, paused: true, reason: 'wado_alerts_paused_hamal_mode' };
  }
  const rawRef = String(payload.referralCode || payload.id || '').replace(/^#/, '');
  const ref = rawRef.replace(/^LUZ-/i, 'WADO-');
  if (ref && processedBookingRefs.has(ref)) {
    return { ok: true, deduplicated: true };
  }

  const isLandingPageCreated =
    payload.type === 'landing_page_created' ||
    payload.actionType === 'landing_page_created';

  if (isLandingPageCreated) {
    const landingBiz = payload.business || payload.provider || {};
    const landingUrl =
      payload.landingPageUrl ||
      (landingBiz.id
        ? `https://www.wado.world/?tab=businesses&biz=${encodeURIComponent(landingBiz.id)}`
        : 'https://www.wado.world/?tab=businesses');
    const opsMsg = [
      `🚀 *New Business Landing Page Created — WADO Operations*`,
      `🏢 *Business:* ${landingBiz.businessNameEn || landingBiz.nameEn || 'N/A'}${landingBiz.businessNameHe ? ` / ${landingBiz.businessNameHe}` : ''}`,
      `👤 *Owner:* ${landingBiz.ownerNameEn || landingBiz.ownerNameHe || 'N/A'}`,
      `📞 *WhatsApp:* ${landingBiz.phone || 'N/A'}`,
      landingBiz.ownerEmail ? `📧 *Gmail:* ${landingBiz.ownerEmail}` : '',
      landingBiz.category ? `🏷️ *Category:* ${landingBiz.category}` : '',
      landingBiz.area ? `📍 *Area:* ${landingBiz.area}` : '',
      `💳 *Billing Status:* ${landingBiz.setupFeePaid ? 'Paid / Active' : 'Pending ₹1,000 Setup Activation'}`,
      `🔗 *Landing Page Link:* ${landingUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    return await sendOrQueueGroupAlert({
      groupJid: WADO_OPERATIONS_GROUP_JID,
      recipientName: 'Wado - operations',
      messages: [opsMsg],
      referralCode: ref || `LP-${landingBiz.id || Date.now()}`,
    });
  }

  const isSignup =
    payload.type === 'signup' ||
    payload.actionType === 'youth_center_signup' ||
    payload.eventType === 'family_signup' ||
    payload.eventType === 'user_signup';

  const provider = payload.provider || {};
  const customer = payload.customer || {};
  const bizName = provider.nameEn || provider.nameHe || 'WADO Partner';
  const summary = payload.serviceOrDateSummary || (isSignup ? 'New User / Family Registration' : 'Session Booking');
  const custName = customer.name || payload.parentName || 'Guest';
  const custPhone = customer.phone || payload.parentPhone || 'N/A';
  const bizJid = toWhatsAppJid(provider.phone);

  let groupMsg = '';
  if (isSignup) {
    groupMsg = [
      `🎟️ *New User Signup — WADO Bookings & Signups*`,
      `👤 *Name:* ${custName}`,
      `📞 *Phone:* ${custPhone}`,
      summary ? `📋 *Details:* ${summary}` : '',
      payload.area ? `📍 *Area:* ${payload.area}` : '',
      ref ? `🏷️ *Ref:* #${ref}` : '',
      `✅ Logged to Google Sheets.`,
    ]
      .filter(Boolean)
      .join('\n');
  } else {
    const providerWaStatusLine = bizJid
      ? `📱 *Provider WhatsApp:* ${provider.phone} _(Pre-onboarding — no auto-message sent to provider)_`
      : `⚠️ *Provider WhatsApp:* אין לספק וואטסאפ רשמי במערכת _(No official WhatsApp on file — manual coordination needed)_`;

    groupMsg = [
      `🎟️ *New Booking Alert — WADO Bookings & Signups*`,
      `🏢 *Business:* ${bizName}`,
      `🗓️ *Session:* ${summary}`,
      `👤 *Customer:* ${custName}`,
      `📞 *Customer Phone:* ${custPhone}`,
      providerWaStatusLine,
      ref ? `🏷️ *Ref:* #${ref}` : '',
      `✅ Logged to Google Sheets.`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  const dispatchRes = await sendOrQueueGroupAlert({
    groupJid: WADO_BOOKINGS_GROUP_JID,
    recipientName: 'Wado | Booking & Signups',
    messages: [groupMsg],
    referralCode: ref,
  });

  if (dispatchRes.queued) {
    return dispatchRes;
  }

  // STRICT PRE-ONBOARDING GUARD:
  // Never send unsolicited WhatsApp messages to a provider before they have explicitly agreed
  // to onboard onto the WADO platform.
  let businessNotified = false;
  if (
    !isSignup &&
    bizJid &&
    provider.onboarded === true &&
    process.env.ALLOW_DIRECT_PROVIDER_WA === 'true'
  ) {
    const bizMsg = [
      `🌴 *New Booking via WADO!*`,
      `Hi ${provider.ownerOrHost || bizName},`,
      `A customer just booked a session with you:`,
      ``,
      `👤 *Customer:* ${custName}`,
      `📞 *WhatsApp:* ${custPhone}`,
      `🗓️ *Details:* ${summary}`,
      ref ? `🏷️ *Ref:* #${ref}` : '',
      ``,
      `Please reach out to confirm if needed. 🙏`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const sentBiz = await activeSock.sendMessage(bizJid, { text: bizMsg });
      businessNotified = true;
      console.log(`[Wado Bot] Sent booking update to onboarded business (${bizJid})`);
      void logWhatsappOutgoingToSheets({
        source: 'wado_bot',
        targetType: 'business',
        recipientName: bizName,
        recipientJidOrPhone: provider.phone || bizJid,
        messageBody: bizMsg,
        referralCode: ref,
        status: 'sent',
        messageId: sentBiz?.key?.id || '',
      });
    } catch (err) {
      console.error(`[Wado Bot] Failed to send update to business (${bizJid}):`, err.message);
    }
  }

  if (ref) processedBookingRefs.add(ref);
  bookingsDispatchedCount++;
  return {
    ok: true,
    sent: true,
    businessNotified,
    hasOfficialProviderWhatsApp: Boolean(bizJid),
  };
}

async function flushPendingAlerts() {
  if (!activeSock || connectionStatus !== 'connected' || isQuietHoursIST()) return;
  while (pendingGroupAlerts.length > 0) {
    const next = pendingGroupAlerts.shift();
    if (next) {
      await sendOrQueueGroupAlert(next);
      await new Promise((r) => setTimeout(r, 600));
    }
  }
}

setInterval(() => {
  void flushPendingAlerts();
}, 5 * 60 * 1000);

// Target Groups Registry (Monitored 24/7)
const TARGET_GROUPS = {
  '120363203819891865@g.us': {
    name: 'הקהילה! חיים בדרום גואה❤',
    shortName: 'hebrew_community',
    lang: 'he',
  },
  '120363429760018768@g.us': {
    name: '(SGC1) South Goa Community Collective',
    shortName: 'sgc1',
    lang: 'en',
  },
  '120363182876398895@g.us': {
    name: 'Parents with Children in South Goa Group',
    shortName: 'parents_kids',
    lang: 'en',
  },
  '120363040585010698@g.us': {
    name: 'House Hunt Canacona 🏘🏘🛖🪴',
    shortName: 'house_hunt',
    lang: 'en',
  },
  '120363046524039125@g.us': {
    name: 'Community Collective South Goa',
    shortName: 'community_collective_1',
    lang: 'en',
  },
  '120363046603080062@g.us': {
    name: 'Community Collective South Goa (Alt)',
    shortName: 'community_collective_2',
    lang: 'en',
  },
};

// Strictly Excluded Groups (Youth Center + WADO internal operational channels)
const EXCLUDED_GROUPS = new Set([
  '120363430775078450@g.us', // Youth center parents
  '120363433315035290@g.us', // Wado - operations
  '120363433275918881@g.us', // Wado | Booking & Signups
  '120363412273000041@g.us', // Wado | Reply radar
  '120363431950289014@g.us', // Wado | Discovry & Moderation Queue
]);

// Directories
const DATA_DIR = path.resolve('data');
const MESSAGES_DIR = path.join(DATA_DIR, 'community-messages');
const DB_PATH = path.join(DATA_DIR, 'community_messages.sqlite');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(MESSAGES_DIR)) fs.mkdirSync(MESSAGES_DIR, { recursive: true });

// Setup SQLite via node:sqlite
let db = null;
try {
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      group_jid TEXT NOT NULL,
      group_name TEXT NOT NULL,
      sender_jid TEXT NOT NULL,
      sender_phone TEXT,
      sender_name TEXT,
      timestamp INTEGER NOT NULL,
      date_str TEXT NOT NULL,
      time_str TEXT NOT NULL,
      text TEXT,
      media_type TEXT,
      category TEXT,
      area TEXT,
      contact_phone TEXT,
      price_info TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_group_date ON messages(group_jid, date_str);
    CREATE INDEX IF NOT EXISTS idx_date ON messages(date_str);
    CREATE INDEX IF NOT EXISTS idx_category ON messages(category);

    CREATE TABLE IF NOT EXISTS hamal_logistics (
      id TEXT PRIMARY KEY,
      group_jid TEXT NOT NULL,
      sender_name TEXT,
      sender_phone TEXT,
      item_type TEXT NOT NULL,
      direction TEXT,
      summary TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      timestamp INTEGER NOT NULL,
      date_str TEXT NOT NULL,
      time_str TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_hamal_status_ts ON hamal_logistics(status, timestamp);
  `);
  console.log(`[Storage] SQLite initialized at ${DB_PATH}`);
} catch (e) {
  console.warn(`[Storage] node:sqlite fallback to JSONL only: ${e.message}`);
}

// Session resolution (Supports: LUZ_WA_CREDS_B64, Secret Files, LUZ_WA_SESSION_GZ_B64, or local folder)
function resolveSessionDir() {
  const cloudDir = path.resolve('.wa-luz-session-cloud');

  // 1. Ultra-lightweight creds string (1.8 KB) — immune to bash ARG_MAX
  const credsB64 = process.env.LUZ_WA_CREDS_B64 || process.env.WA_CREDS_B64;
  if (credsB64) {
    if (fs.existsSync(cloudDir)) fs.rmSync(cloudDir, { recursive: true, force: true });
    fs.mkdirSync(cloudDir, { recursive: true });
    const jsonStr = Buffer.from(credsB64.trim(), 'base64').toString('utf8');
    fs.writeFileSync(path.join(cloudDir, 'creds.json'), jsonStr, 'utf8');
    console.log(`[Session] Loaded WhatsApp creds from LUZ_WA_CREDS_B64 into ${cloudDir}`);
    return cloudDir;
  }

  // 2. Secret file on disk (Render Secret Files /etc/secrets/)
  const secretCandidates = [
    '/etc/secrets/creds.json',
    path.resolve('.wa-luz-creds.json'),
    '/etc/secrets/session.b64',
    '/etc/secrets/.wa-luz-session.b64',
  ];
  for (const s of secretCandidates) {
    if (fs.existsSync(s)) {
      if (s.endsWith('.json')) {
        if (fs.existsSync(cloudDir)) fs.rmSync(cloudDir, { recursive: true, force: true });
        fs.mkdirSync(cloudDir, { recursive: true });
        fs.copyFileSync(s, path.join(cloudDir, 'creds.json'));
        console.log(`[Session] Loaded WhatsApp creds from secret file ${s}`);
        return cloudDir;
      }
      if (s.endsWith('.b64')) {
        const raw = fs.readFileSync(s, 'utf8').trim();
        if (fs.existsSync(cloudDir)) fs.rmSync(cloudDir, { recursive: true, force: true });
        fs.mkdirSync(cloudDir, { recursive: true });
        const tarPath = path.resolve('.wa-cloud.tar.gz');
        fs.writeFileSync(tarPath, Buffer.from(raw, 'base64'));
        execSync(`tar -xzf "${tarPath}" -C "${cloudDir}"`);
        fs.rmSync(tarPath, { force: true });
        console.log(`[Session] Unpacked LUZ session from secret file ${s}`);
        return cloudDir;
      }
    }
  }

  // 3. Fallback to full tar.gz base64 string
  const rawB64 = process.env.LUZ_WA_SESSION_GZ_B64 || process.env.WA_SESSION_GZ_B64;
  if (rawB64) {
    if (fs.existsSync(cloudDir)) fs.rmSync(cloudDir, { recursive: true, force: true });
    fs.mkdirSync(cloudDir, { recursive: true });
    const tarPath = path.resolve('.wa-cloud.tar.gz');
    fs.writeFileSync(tarPath, Buffer.from(rawB64.trim(), 'base64'));
    execSync(`tar -xzf "${tarPath}" -C "${cloudDir}"`);
    fs.rmSync(tarPath, { force: true });
    console.log(`[Session] Unpacked LUZ session from environment variable into ${cloudDir}`);
    return cloudDir;
  }

  // 4. Local folder
  const localCandidates = [
    path.resolve('.wa-luz-session'),
    path.resolve('c:/Antigravity/GOA/.wa-luz-session'),
  ];
  for (const c of localCandidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('No LUZ WhatsApp session directory found!');
}

// Prepare Baileys (prefer latest root @whiskeysockets/baileys)
let baileysPkg;
try {
  baileysPkg = require('@whiskeysockets/baileys');
} catch (e) {
  baileysPkg = require(path.resolve('services/whatsapp-scraper/node_modules/@whiskeysockets/baileys'));
}
const makeWASocket = baileysPkg.default || baileysPkg;
const {
  useMultiFileAuthState,
  DisconnectReason,
  Browsers,
  fetchLatestWaWebVersion,
  fetchLatestBaileysVersion,
} = baileysPkg;

// Area extractor
function extractArea(text) {
  if (/פטנם|פאטנם|patnem/i.test(text)) return 'Patnem';
  if (/פאלולם|פלולם|palolem/i.test(text)) return 'Palolem';
  if (/אגונדה|agonda/i.test(text)) return 'Agonda';
  if (/גלגיבגה|galgibaga/i.test(text)) return 'Galgibaga';
  if (/קולום|colomb/i.test(text)) return 'Colomb';
  if (/צ'אודי|chaudi/i.test(text)) return 'Chaudi';
  if (/טלפונה|talpona/i.test(text)) return 'Talpona';
  if (/קנאקונה|canacona/i.test(text)) return 'Canacona';
  return 'South Goa';
}

// Phone extractor
function extractPhone(text, fallback = '') {
  const match = text.match(
    /(\+?\d{2,3}[-\s]?\d{2,4}[-\s]?\d{3}[-\s]?\d{3,4}|\b05\d[-\s]?\d{3}[-\s]?\d{4}\b|\b[6-9]\d{9}\b)/
  );
  return match ? match[0].replace(/[^\d+]/g, '') : fallback;
}

// Price extractor
function extractPrice(text) {
  const inrMatch = text.match(/(\d[\d,]*)\s*(?:k|thousand|רופי|רופיות|rs|inr|₹|\/-)/i);
  if (inrMatch) {
    let num = parseInt(inrMatch[1].replace(/,/g, ''), 10) || 0;
    if (num < 100 && /k\b/i.test(inrMatch[0])) num *= 1000;
    if (num > 0) return `₹${num.toLocaleString('en-IN')}`;
  }
  const ilsMatch = text.match(/(?:₪|ש"ח|שח)\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:₪|ש"ח|שח)/i);
  if (ilsMatch) {
    const val = ilsMatch[1] || ilsMatch[2];
    return `₪${val}`;
  }
  if (/free|חופשי|חינם|donation|דאנא|תרומה/i.test(text)) return 'Free / Donation';
  return '';
}

// Category classifier
function classifyMessage(text) {
  const clean = text.toLowerCase();
  if (
    /1\s*bhk|2\s*bhk|3\s*bhk|bhk|house|villa|apartment|flat|studio|cottage|room|sublet|for rent|looking for rent|דירה|בית|להשכרה|סאבלט|חדר|וילה|קוטג'/.test(
      clean
    )
  ) {
    return 'housing';
  }
  if (
    /ride|taxi|cab|airport|carpool|mule|delivery|luggage|parcel|flying|flight|טרמפ|נסיעה|שדה תעופה|טיסה|טסים|מונית|משלוח|חבילה|מקום במזוודה/.test(
      clean
    )
  ) {
    return 'rides_delivery';
  }
  if (
    /kids|children|toddler|baby|family|homeschool|forest school|playgroup|ילדים|פעוטות|תינוקות|משפחות|משפחה|חוג|קייטנה|הורים/.test(
      clean
    )
  ) {
    return 'kids_family';
  }
  if (
    /workshop|event|ceremony|kirtan|concert|yoga|sound healing|jam|ecstatic|gathering|סדנה|סדנת|מעגל|אירוע|הופעה|ג'אם|יוגה|סאונד הילינג|קבלת שבת/.test(
      clean
    )
  ) {
    return 'events_workshops';
  }
  if (
    /selling|for sale|buying|scooter|activa|bike|helmet|second hand|למכירה|למסירה|קונה|מחפש לקנות|אופנוע|קטנוע|סקוטר|קסדה|יד שניה/.test(
      clean
    )
  ) {
    return 'buy_sell';
  }
  return 'general_chat';
}

// Ingest message
function recordMessage(msgObj) {
  const {
    id,
    groupJid,
    groupName,
    senderJid,
    senderPhone,
    senderName,
    timestamp,
    text,
    mediaType,
  } = msgObj;

  const dateObj = new Date(timestamp * 1000);
  const dateStr = dateObj.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
  const timeStr = dateObj.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' }); // HH:MM:SS

  const category = classifyMessage(text);
  const area = extractArea(text);
  const contactPhone = extractPhone(text, senderPhone);
  const priceInfo = extractPrice(text);
  const createdAt = new Date().toISOString();

  totalMessagesCaptured++;

  if (db) {
    try {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO messages (
          id, group_jid, group_name, sender_jid, sender_phone, sender_name,
          timestamp, date_str, time_str, text, media_type, category,
          area, contact_phone, price_info, created_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?
        )
      `);
      stmt.run(
        id,
        groupJid,
        groupName,
        senderJid,
        senderPhone,
        senderName,
        timestamp,
        dateStr,
        timeStr,
        text,
        mediaType,
        category,
        area,
        contactPhone,
        priceInfo,
        createdAt
      );
    } catch (err) {
      console.error(`[SQLite Error]`, err.message);
    }
  }

  const jsonlFile = path.join(MESSAGES_DIR, `${dateStr}.jsonl`);
  const record = {
    id,
    groupJid,
    groupName,
    senderJid,
    senderPhone,
    senderName,
    timestamp,
    dateStr,
    timeStr,
    text,
    mediaType,
    category,
    area,
    contactPhone,
    priceInfo,
    createdAt,
  };
  fs.appendFileSync(jsonlFile, JSON.stringify(record) + '\n', 'utf8');
  void syncCommunityMessageToSheets(record);
  void analyzeAndDispatchReplyRadar(record);
  void analyzeAndDispatchDiscovery(record);

  console.log(
    `[${timeStr}] [${groupName.slice(0, 20)}] [${category.toUpperCase()}] ${senderName || senderPhone}: ${text.slice(0, 60).replace(/\n/g, ' ')}...`
  );
}

// ============================================================================
// REPLY RADAR ENGINE -> Routes High-Intent Queries to "Wado | Reply radar"
// ============================================================================
function detectLanguage(text) {
  return /[\u0590-\u05FF]/.test(text) ? 'he' : 'en';
}

function matchTier1BusinessForQuery(text) {
  if (/jachnun|ג'?חנון|malawach|שבת.*אוכל|אוכל.*שבת/i.test(text)) {
    return {
      bizId: 'prod-biz-chana-jachnun',
      nameEn: 'Chana Handmade Jachnun',
      nameHe: 'צ׳אנה (ג׳חנון ביתי)',
    };
  }
  if (/mindbody|subconscious|תת-מודע|אימון רגשי|ליווי רגשי|life coach/i.test(text)) {
    return {
      bizId: 'prod-biz-mor-mindbody-coach',
      nameEn: 'Mor MindBody Coaching',
      nameHe: 'מור — אימון גוף-נפש',
    };
  }
  if (/agonda.*(resort|stay|hotel|spa|pool|room|cottage)|simrose/i.test(text)) {
    return {
      bizId: 'prod-biz-simrose-agonda',
      nameEn: 'Simrose Resort (Agonda)',
      nameHe: 'Simrose Resort באגונדה',
    };
  }
  if (/ayurved|panchakarma|abhyanga|איורוודה|פנצ'?קרמה|palm trees/i.test(text)) {
    return {
      bizId: 'prod-biz-palm-trees-ayurveda',
      nameEn: 'The Palm Trees Ayurvedic Heritage',
      nameHe: 'The Palm Trees איורוודה ויוגה',
    };
  }
  if (/kranti|ytt|teacher training|ashtanga|vinyasa.*patnem/i.test(text)) {
    return {
      bizId: 'prod-biz-kranti-yoga-patnem',
      nameEn: 'Kranti Yoga Tradition (Patnem)',
      nameHe: 'Kranti Yoga בפטנם',
    };
  }
  if (/bhakti|eco.*resort|organic.*colomb/i.test(text)) {
    return {
      bizId: 'prod-biz-bhakti-kutir-colomb',
      nameEn: 'Bhakti Kutir (Colomb)',
      nameHe: 'Bhakti Kutir בקולום',
    };
  }
  if (/art resort|live music.*palolem/i.test(text)) {
    return {
      bizId: 'prod-biz-art-resort-palolem',
      nameEn: 'Art Resort Goa (Palolem)',
      nameHe: 'Art Resort בפאלולם',
    };
  }
  if (/ciarans|palolem.*(resort|spa|boutique)/i.test(text)) {
    return {
      bizId: 'prod-biz-ciarans-palolem',
      nameEn: 'Ciarans Beach Resort & Eco-Spa (Palolem)',
      nameHe: 'Ciarans בפאלולם',
    };
  }
  if (/cuba patnem|patnem.*beach hut/i.test(text)) {
    return {
      bizId: 'prod-biz-cuba-patnem',
      nameEn: 'Cuba Patnem',
      nameHe: 'Cuba Patnem',
    };
  }
  if (/roundcube/i.test(text)) {
    return {
      bizId: 'prod-biz-roundcube-patnem',
      nameEn: 'Roundcube (Patnem / Palolem)',
      nameHe: 'Roundcube בפטנם',
    };
  }
  if (/earth yoga/i.test(text)) {
    return {
      bizId: 'prod-biz-earth-yoga-village',
      nameEn: 'Earth Yoga Village (Colomb)',
      nameHe: 'Earth Yoga Village בקולום',
    };
  }
  return null;
}

function buildReplyRadarAlert(record) {
  const text = (record.text || '').trim();
  if (text.length < 12 || processedRadarMsgIds.has(record.id)) return null;

  // Ignore obvious offers / advertisements from sellers
  if (
    /(?:for rent|available from|join us|book your spot|dm me|whatsapp me|למכירה|מוזמנים|הרשמה בקישור|להשכרה מהיום)/i.test(
      text
    ) &&
    !/\?/.test(text)
  ) {
    return null;
  }

  const isHebrewQuery =
    /(?:מחפש|מחפשת|מחפשים|מישהו מכיר|מי מכיר|יש למישהו המלצה|אשמח להמלצה|מחפש המלצה|איפה יש|איפה אפשר|צריך עזרה|דרוש|דרושה|מכירים מישהו|ממליצים על|יודעים איפה)/i.test(
      text
    );
  const isEnglishQuery =
    /(?:looking for|anyone know|any recommendations|recommend a|can someone recommend|does anyone have|where can i find|searching for|need a good|\biso\b|in search of|who teaches|looking to rent)/i.test(
      text
    );

  if (!isHebrewQuery && !isEnglishQuery) return null;

  const isHebrew = detectLanguage(text) === 'he' || isHebrewQuery;
  const snippet = text.length > 260 ? text.slice(0, 260) + '...' : text;

  let topicLabel = 'General Community Request';
  let deepLink = 'https://www.wado.world/';
  let draftReply = '';

  const tier1Match = matchTier1BusinessForQuery(text);
  if (tier1Match) {
    topicLabel = `Tier 1 Match: ${tier1Match.nameEn}`;
    deepLink = `https://www.wado.world/?biz=${tier1Match.bizId}`;
    draftReply = isHebrew
      ? `היי! ממליץ בחום לבדוק את *${tier1Match.nameHe}* — כל הפרטים, השעות ותיאום ישיר נמצאים כאן ב-WADO 👇\n${deepLink}`
      : `Hey! Definitely check out *${tier1Match.nameEn}* — you can view their full details, hours, and connect directly on WADO 👇\n${deepLink}`;
  } else if (/kids|child|baby|toddler|babysit|nanny|playgroup|camp|school|ילדים|תינוק|פעוט|בייביסיטר|חוג|מתנס|מתנ"ס|משפחות/i.test(text)) {
    topicLabel = 'Kids & Family / Youth Center';
    deepLink = 'https://www.wado.world/?tab=youth_center';
    draftReply = isHebrew
      ? `היי! ממליץ בחום לבדוק בעמוד מרכז הנוער והמשפחות של WADO, מרוכזים שם כל החוגים, הפעילויות והחיבורים למשפחות בדרום גואה 👇\n${deepLink}`
      : `Hey! Check out the WADO Youth Center & Family hub — all upcoming kids activities, playgroups, and family resources in South Goa are listed right here 👇\n${deepLink}`;
  } else if (/villa|house|room|apartment|1bhk|2bhk|3bhk|bhk|sublet|stay|rent|cottage|וילה|דירה|חדר|להשכרה|סאבלט|בית/i.test(text)) {
    topicLabel = 'Housing & Villas';
    deepLink = 'https://www.wado.world/?tab=explore';
    draftReply = isHebrew
      ? `היי! כדאי להציץ ב-WADO, אנחנו מרכזים שם בתים, וילות ואירועים עדכניים בדרום גואה ישירות מול מארחים בקהילה 👇\n${deepLink}`
      : `Hey! You can check WADO — it lists verified local stays, villas, and community listings in South Goa 👇\n${deepLink}`;
  } else if (/yoga|massage|sound|heal|breath|therap|coach|driver|taxi|cab|scooter|bike|clean|maid|cook|food|chef|doctor|dentist|יוגה|עיסוי|מסאז|מטפל|סאונד|נהג|מונית|אופנוע|קטנוע|אוכל|בישול|שף|מאמן/i.test(text)) {
    topicLabel = 'Local Pros & Wellness Services';
    deepLink = 'https://www.wado.world/?tab=businesses';
    draftReply = isHebrew
      ? `היי! ממליץ לבדוק באינדקס העסקים והמטפלים של WADO, יש שם רשימה מסודרת של בעלי מקצוע מאומתים בדרום גואה ואפשר לתאם תור או ליצור קשר ישירות 👇\n${deepLink}`
      : `Hey! Check out the WADO Community Businesses directory — there's a curated list of verified local pros, teachers, and services in South Goa where you can book or connect directly 👇\n${deepLink}`;
  } else if (/event|workshop|kirtan|jam|ecstatic|dance|music|party|shabbat|circle|retreat|אירוע|סדנה|מעגל|קבלת שבת|מסיבה|הופעה|ג'אם|אקסטטיק/i.test(text)) {
    topicLabel = 'Events & Workshops';
    deepLink = 'https://www.wado.world/?tab=explore';
    draftReply = isHebrew
      ? `היי! כל האירועים, הסדנאות וקבלות השבת בדרום גואה מרוכזים בלוח החי של WADO לפי ימים ומיקומים 👇\n${deepLink}`
      : `Hey! All upcoming events, workshops, and gatherings in South Goa are updated daily on WADO 👇\n${deepLink}`;
  } else {
    if (!/\?|פטנם|פאלולם|אגונדה|גואה|patnem|palolem|agonda|goa/i.test(text)) {
      return null;
    }
    draftReply = isHebrew
      ? `היי! מוזמן לבדוק ב-WADO — מרוכזים שם כל האירועים, הספקים והשירותים בדרום גואה במקום אחד 👇\n${deepLink}`
      : `Hey! You might find what you're looking for on WADO — the live hub for South Goa events, stays, and local services 👇\n${deepLink}`;
  }

  const contextMsg = [
    `🎯 *Reply Radar — High-Intent Lead*`,
    `📍 *Group:* ${record.groupName}`,
    `👤 *Sender:* ${record.senderName || record.senderPhone}`,
    `🏷️ *Topic:* ${topicLabel}`,
    `🗺️ *Area:* ${record.area}`,
    `💬 *Query:* "${snippet}"`,
    ``,
    `👇 *Long-press & copy the drafted reply below to paste in the source group:*`,
  ].join('\n');

  return { contextMsg, draftReply };
}

async function analyzeAndDispatchReplyRadar(record) {
  if (WADO_ALERTS_PAUSED) return;
  const hit = buildReplyRadarAlert(record);
  if (!hit) return;

  processedRadarMsgIds.add(record.id);
  radarHitsCount++;
  await sendOrQueueGroupAlert({
    groupJid: WADO_REPLY_RADAR_GROUP_JID,
    recipientName: 'Wado | Reply radar',
    messages: [hit.contextMsg, hit.draftReply],
  });
}

// ============================================================================
// DISCOVERY & MODERATION ENGINE -> Routes New Supply to "Wado | Discovry & Moderation Queue"
// Throttled & batched to prevent group noise, while Google Sheets logs 100% of messages
// ============================================================================
function extractDiscoveryItem(record) {
  const text = (record.text || '').trim();
  // Filter out very short or empty noise
  if (text.length < 50) return null;

  const fingerprint = text.toLowerCase().replace(/[^a-z0-9\u0590-\u05FF]/g, '').slice(0, 90);
  if (!fingerprint || processedDiscoveryFingerprints.has(fingerprint)) return null;

  // Skip if it's purely a question/search (handled by Reply Radar)
  if (buildReplyRadarAlert(record)) return null;

  let supplyType = null;
  if (
    record.category === 'events_workshops' &&
    /(?:workshop|retreat|kirtan|ecstatic|sound healing|ceremony|gathering|tickets|rsvp|book|pm|am|סדנה|סדנת|קבלת שבת|מעגל|הופעה|ג'אם|שיעור|מזמינים|הרשמה)/i.test(
      text
    )
  ) {
    supplyType = 'Event / Workshop';
  } else if (
    record.category === 'housing' &&
    /(?:available|for rent|per month|bhk|furnished|wifi|להשכרה|פנוי מ|פנויה|וילה|דירה)/i.test(text) &&
    !/looking for|searching for|מחפש|מחפשת/i.test(text)
  ) {
    supplyType = 'Stay / Villa / Rental';
  } else if (
    /(?:offering|sessions|1:1|massage|therapy|healing|coaching|taxi|airport transfer|homemade|catering|dm me|whatsapp|טיפולים|סשנים|מוניות|הסעות|אוכל ביתי|לתיאום)/i.test(
      text
    ) &&
    (Boolean(record.contactPhone) || Boolean(record.priceInfo) || text.length >= 90)
  ) {
    supplyType = 'Business / Service Provider';
  } else if (
    record.category === 'kids_family' &&
    /(?:camp|playgroup|class|babysitting|offering|קייטנה|חוג|סדנה לילדים|פעילות לילדים)/i.test(text) &&
    !/looking for|מחפש|מחפשת/i.test(text)
  ) {
    supplyType = 'Kids & Family Activity';
  }

  if (!supplyType) return null;

  processedDiscoveryFingerprints.add(fingerprint);
  if (processedDiscoveryFingerprints.size > 500) {
    const first = processedDiscoveryFingerprints.values().next().value;
    if (first) processedDiscoveryFingerprints.delete(first);
  }

  // Quality filter for WhatsApp notification: require actionable signal (Phone OR Price OR Specific Location OR detailed text)
  const hasExtractedPhone = Boolean(record.contactPhone && record.contactPhone.length >= 8);
  const hasPrice = Boolean(record.priceInfo && record.priceInfo.length > 0);
  const hasSpecificArea = record.area && record.area !== 'South Goa';
  const isActionable = hasExtractedPhone || hasPrice || hasSpecificArea || text.length >= 95;

  if (!isActionable) {
    // Logged in Google Sheets as normal, but omitted from WhatsApp group to prevent spam
    return null;
  }

  const hasHe = /[\u0590-\u05FF]/.test(text);
  const hasEn = /[a-zA-Z]{4,}/.test(text);
  const langTag = hasHe && hasEn ? 'HE+EN' : hasHe ? 'HE' : 'EN';
  const phoneStatus = hasExtractedPhone
    ? record.contactPhone
    : 'No phone in text (Direct reply via group)';
  const snippet = text.length > 240 ? text.slice(0, 240) + '...' : text;

  return {
    id: record.id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    supplyType,
    groupName: record.groupName,
    area: record.area || 'South Goa',
    sender: record.senderName || record.senderPhone || 'Unknown',
    phoneStatus,
    priceInfo: record.priceInfo || 'Not specified',
    langTag,
    snippet,
    timeStr: record.timeStr || '',
  };
}

async function flushDiscoveryQueue(reason = 'batch') {
  if (WADO_ALERTS_PAUSED) return { ok: true, paused: true, count: 0 };
  if (pendingDiscoveryQueue.length === 0) return { ok: true, count: 0 };
  if (isQuietHoursIST()) {
    console.log(
      `[Discovery Queue] Quiet hours active (22:00-08:00 IST), keeping ${pendingDiscoveryQueue.length} items buffered.`
    );
    return { ok: false, error: 'quiet_hours', count: pendingDiscoveryQueue.length };
  }

  const itemsToFlush = pendingDiscoveryQueue.splice(0, pendingDiscoveryQueue.length);
  lastDiscoveryFlushTime = Date.now();

  // If single item, send clean concise card
  if (itemsToFlush.length === 1) {
    const it = itemsToFlush[0];
    const msg = [
      `🌱 *New Supply Detected — Moderation Queue*`,
      `🏷️ *Type:* ${it.supplyType}`,
      `📍 *Source Group:* ${it.groupName}`,
      `🗺️ *Area:* ${it.area}`,
      `👤 *Sender:* ${it.sender}`,
      `📞 *Contact:* ${it.phoneStatus}`,
      `💰 *Price:* ${it.priceInfo}`,
      ``,
      `📝 *Original Post:*`,
      it.snippet,
      ``,
      `🔗 *Review & Approve in WADO Admin:* https://www.wado.world/?admin=1`,
    ].join('\n');

    await sendOrQueueGroupAlert({
      groupJid: WADO_DISCOVERY_GROUP_JID,
      recipientName: 'Wado | Discovry & Moderation Queue',
      messages: [msg],
    });
    console.log(`[Discovery Queue] Sent single discovery alert (reason: ${reason})`);
    return { ok: true, count: 1 };
  }

  // If multiple items, send unified digest to eliminate notification flooding
  const digestLines = [
    `🌱 *WADO Discovery — New Supply Digest (${itemsToFlush.length} items)*`,
    `━━━━━━━━━━━━━━━━━━━━`,
  ];

  itemsToFlush.forEach((it, idx) => {
    digestLines.push(
      `${idx + 1}️⃣ *${it.supplyType}* | 📍 ${it.area}`,
      `👤 *Sender:* ${it.sender}`,
      `📞 *Contact:* ${it.phoneStatus} | 💰 *Price:* ${it.priceInfo}`,
      `📝 *Post:* "${it.snippet}"`,
      `────────────────────`
    );
  });

  digestLines.push(
    `📋 *All community listings are documented in Google Sheets.*`,
    `🔗 *Review & Approve in WADO Admin:* https://www.wado.world/?admin=1`
  );

  const digestMsg = digestLines.join('\n');

  await sendOrQueueGroupAlert({
    groupJid: WADO_DISCOVERY_GROUP_JID,
    recipientName: 'Wado | Discovry & Moderation Queue',
    messages: [digestMsg],
  });

  console.log(
    `[Discovery Queue] Flushed ${itemsToFlush.length} items to Wado Discovery group (reason: ${reason})`
  );
  return { ok: true, count: itemsToFlush.length };
}

async function analyzeAndDispatchDiscovery(record) {
  if (WADO_ALERTS_PAUSED) return;
  const item = extractDiscoveryItem(record);
  if (!item) return;

  discoveryHitsCount++;
  pendingDiscoveryQueue.push(item);
  console.log(
    `[Discovery Queue] Queued new supply: ${item.supplyType} (${item.area}). Buffer: ${pendingDiscoveryQueue.length}/${DISCOVERY_BATCH_MAX_ITEMS}`
  );

  // If buffer reached threshold and outside quiet hours, flush immediately
  if (pendingDiscoveryQueue.length >= DISCOVERY_BATCH_MAX_ITEMS && !isQuietHoursIST()) {
    await flushDiscoveryQueue('threshold_reached');
  }
}

async function syncCommunityMessageToSheets(record) {
  if (!GAS_WEBHOOK_URL) return;
  try {
    await fetch(GAS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        event: 'luz.community_message',
        message: record,
      }),
    });
  } catch (err) {
    // Non-fatal background sync
  }
}

async function hydrateMessagesFromSheets() {
  if (!GAS_WEBHOOK_URL || !db) return;
  try {
    const res = await fetch(`${GAS_WEBHOOK_URL}?action=community_messages&limit=250`, {
      method: 'GET',
      redirect: 'follow',
    });
    const json = await res.json().catch(() => null);
    if (!json || !json.ok || !Array.isArray(json.items)) return;

    const stmt = db.prepare(`
      INSERT OR IGNORE INTO messages (
        id, group_jid, group_name, sender_jid, sender_phone, sender_name,
        timestamp, date_str, time_str, text, media_type, category,
        area, contact_phone, price_info, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let restored = 0;
    for (const m of json.items) {
      if (!m.id) continue;
      stmt.run(
        m.id,
        m.groupJid || '',
        m.groupName || '',
        m.senderJid || '',
        m.senderPhone || '',
        m.senderName || '',
        Number(m.timestamp) || 0,
        m.dateStr || '',
        m.timeStr || '',
        m.text || '',
        m.mediaType || '',
        m.category || 'general',
        m.area || 'South Goa',
        m.contactPhone || '',
        m.priceInfo || '',
        m.createdAt || ''
      );
      restored++;
    }
    if (restored > 0) {
      console.log(`[Cloud Hydration] Restored ${restored} community messages from Google Sheets into SQLite.`);
    }
  } catch (err) {
    console.warn('[Cloud Hydration] Could not hydrate from Sheets:', err.message);
  }
}

// Summary queries for API
function getMessagesForDate(targetDate) {
  if (db) {
    try {
      const stmt = db.prepare(`SELECT * FROM messages WHERE date_str = ? ORDER BY timestamp ASC`);
      return stmt.all(targetDate);
    } catch (e) {}
  }
  const jsonlFile = path.join(MESSAGES_DIR, `${targetDate}.jsonl`);
  if (fs.existsSync(jsonlFile)) {
    return fs
      .readFileSync(jsonlFile, 'utf8')
      .split('\n')
      .filter((l) => l.trim().length > 0)
      .map((l) => JSON.parse(l));
  }
  return [];
}

// ============================================================================
// HAMAL EMERGENCY LOGISTICS ENGINE ("מערך תמיכה גללי מילר-להב" + "חמל להב-מילר")
// Multi-group unified rides/equipment tracker + Hebrew Fuzzy match + Sheet commands.
// Replies ONLY when tagged/mentioned in the group (no unsolicited spam).
// ============================================================================
function isHamalSupportGroupSubject(subject) {
  const s = String(subject || '').trim();
  if (!s) return false;
  return (
    /מערך תמיכה/i.test(s) ||
    (/חמ"?ל/i.test(s) && (/להב|מילר/i.test(s))) ||
    (/מילר/i.test(s) && /להב/i.test(s)) ||
    (/גללי/i.test(s) && (/מילר|להב|תמיכה/i.test(s))) ||
    (/miller/i.test(s) && /lahav/i.test(s)) ||
    /general support network/i.test(s)
  );
}

async function discoverHamalGroupOnConnect(sock) {
  try {
    const groups = await sock.groupFetchAllParticipating();
    let found = 0;
    for (const [jid, meta] of Object.entries(groups || {})) {
      const subj = meta?.subject || '';
      checkedGroupSubjects.set(jid, subj);
      if (isHamalSupportGroupSubject(subj)) {
        hamalSupportGroups.set(jid, subj);
        found++;
        console.log(`🚑 [Hamal Bot] Auto-discovered support/hamal group: "${subj}" (${jid})`);
      }
    }
    if (found === 0) {
      console.log(`ℹ️ [Hamal Bot] Support groups not found on connect yet — will auto-detect dynamically.`);
    }
  } catch (err) {
    console.warn('[Hamal Bot] Could not fetch participating groups on connect:', err.message);
  }
  return Array.from(hamalSupportGroups.keys());
}

async function isHamalSupportGroup(sock, remoteJid) {
  if (!remoteJid || !remoteJid.endsWith('@g.us')) return false;
  if (hamalSupportGroups.has(remoteJid)) return true;
  if (checkedGroupSubjects.has(remoteJid)) {
    return isHamalSupportGroupSubject(checkedGroupSubjects.get(remoteJid));
  }
  try {
    const meta = await sock.groupMetadata(remoteJid);
    const subj = meta?.subject || '';
    checkedGroupSubjects.set(remoteJid, subj);
    if (isHamalSupportGroupSubject(subj)) {
      hamalSupportGroups.set(remoteJid, subj);
      console.log(`🚑 [Hamal Bot] Dynamically matched support/hamal group: "${subj}" (${remoteJid})`);
      return true;
    }
  } catch {
    checkedGroupSubjects.set(remoteJid, '');
  }
  return false;
}

// Fuzzy Hebrew matching (Levenshtein + prefix stripping, inspired by Doron Sadeh's community-calendars)
function levenshteinBounded(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function hasFuzzyHebrewKeyword(text, targets) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^\u0590-\u05FFa-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  for (const w of words) {
    const stripped = w.length > 3 && /^[בלמהושכ]/.test(w) ? w.slice(1) : w;
    for (const target of targets) {
      const maxDist = target.length >= 6 ? 2 : target.length >= 4 ? 1 : 0;
      if (w.includes(target) || stripped.includes(target)) return true;
      if (maxDist > 0 && (levenshteinBounded(w, target) <= maxDist || levenshteinBounded(stripped, target) <= maxDist)) {
        return true;
      }
    }
  }
  return false;
}

function isBotMentionedInGroup(msg, text) {
  const ctx =
    msg.message?.extendedTextMessage?.contextInfo ||
    msg.message?.imageMessage?.contextInfo ||
    msg.message?.videoMessage?.contextInfo ||
    null;

  const mentioned = Array.isArray(ctx?.mentionedJid) ? ctx.mentionedJid : [];
  if (mentioned.length > 0 && activeUser) {
    const myPhone = String(activeUser.id || '').split(':')[0].split('@')[0];
    const myLid = String(activeUser.lid || '').split(':')[0].split('@')[0];
    for (const mJid of mentioned) {
      const mNum = String(mJid || '').split(':')[0].split('@')[0];
      if ((myPhone && mNum === myPhone) || (myLid && mNum === myLid)) {
        return true;
      }
    }
  }

  return /(?:@wado\b|וואדו|!רשימה|רשימה!|!הסעות|הסעות!|!ציוד|!לוגיסטיקה|!נסיעות|!משימות|!משימה|!סטטוס|!מיקום|\/רשימה|\/הסעות|!list\b|list!|!rides\b|!supplies\b|!logistics\b|!status\b|!tasks\b|!location\b)/i.test(
    text
  );
}

function detectReplyLanguage(cleanText, groupName) {
  if (/[\u0590-\u05FF]/.test(cleanText)) return 'he';
  if (/[a-zA-Z]{2,}/.test(cleanText)) return 'en';
  // Empty tag: match group's language (English for "Miller-Lahav General Support Network", Hebrew otherwise)
  return /[a-zA-Z]{4,}/.test(String(groupName || '')) && !/[\u0590-\u05FF]/.test(String(groupName || ''))
    ? 'en'
    : 'he';
}

function isNoiseOrAnnouncementMessage(text) {
  const s = String(text || '').trim();
  if (s.length < 10) return true;
  // Ignore long community/medical updates, bot intros, and meta-discussions
  if (s.length > 420) return true;
  if (
    /הוספנו לקבוצה עוזר|צירפנו לקבוצה עוזר|we added a quiet helper bot|הודעה לחמל:|הבוט מחובר ועובד|רצינו לשתף עדכון|wanted to share a short update|הילדים מטופלים בבית החולים|the children are being treated at the hospital|חוזרים לפעילות הרגילה|מעגל הורים|סקר/i.test(
      s
    )
  ) {
    return true;
  }
  return false;
}

async function callGeminiFlash(promptText, expectJson = false) {
  if (!GEMINI_API_KEY) return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const body = {
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 700,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.warn(`[Gemini AI] HTTP ${res.status}`);
      return null;
    }
    const json = await res.json();
    const out = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return out.trim() || null;
  } catch (err) {
    console.warn('[Gemini AI] Request failed:', err.message);
    return null;
  }
}

async function aiClassifyHamalMessage(text, senderName) {
  if (isNoiseOrAnnouncementMessage(text)) return null;
  const regexResult = classifyHamalLogisticsMessage(text);
  if (!GEMINI_API_KEY) return regexResult;

  // Quick pre-gate so we don't burn API calls on "תודה!" / "אמן" / "לב"
  if (
    !regexResult &&
    !/ויקטור|victor|מרגאו|מרקגאו|margao|בי"?ח|hospital|מונית|רכב|טרמפ|הסעה|נוסע|יוצא|חוזר|ציוד|קופס|אוכל|ארוח|תרופות|מטען|בגדים|להביא|להעביר|לאסוף|taxi|car|ride|driving|going|food|box|supplies|deliver|bring|pick/i.test(
      text
    )
  ) {
    return null;
  }

  const prompt = `You are a strict logistics triage filter for an emergency WhatsApp support group in Goa helping families at Victor Hospital (Margao).
Classify this message from "${senderName}":
"""${text}"""

Return ONLY valid JSON with:
- "type": one of "ride_offer" (someone offering a car/taxi/ride or space for items/people), "ride_need" (someone asking for a ride/lift), "equipment" (someone asking to send/bring/pick up physical items like food, boxes, clothes, meds, chargers), or "ignore" (general updates, medical status updates, bot explanations, thank-yous, discussions, jokes, or anything NOT an actionable ride/delivery).
- "direction": "to_hospital" | "from_hospital" | "general"
- "summary": concise 1-line summary in the SAME language as the message (max 110 chars, keeping key time/area/item details).

If there is ANY doubt that it's a general announcement or chat rather than a concrete ride or delivery, return "type": "ignore".`;

  const raw = await callGeminiFlash(prompt, true);
  if (!raw) return regexResult;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.type === 'ignore') return null;
    if (!['ride_offer', 'ride_need', 'equipment'].includes(parsed.type)) return null;
    return {
      itemType: parsed.type,
      direction: ['to_hospital', 'from_hospital', 'general'].includes(parsed.direction) ? parsed.direction : 'general',
      summary: String(parsed.summary || text).replace(/\s+/g, ' ').trim().slice(0, 140),
    };
  } catch {
    return regexResult;
  }
}

async function aiBuildHamalMatchesReply(items, lang = 'he') {
  if (!GEMINI_API_KEY || items.length === 0) return null;

  const nowTime = new Date().toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const serialized = items.map((it, i) => ({
    idx: i + 1,
    type: it.item_type || it.itemType,
    sender: it.sender_name || it.senderName || 'Member',
    time: String(it.time_str || it.timeStr || '').slice(0, 5),
    direction: it.direction || 'general',
    text: it.summary || it.raw_text || '',
  }));

  const targetLang = lang === 'en' ? 'English' : 'Hebrew';
  const portalUrl = lang === 'en' ? 'https://hamal-goa.pages.dev/?lang=en' : 'https://hamal-goa.pages.dev';

  const prompt = `You are the Logistics Coordinator AI for the Goa emergency hospital support group (Victor Hospital, Margao).
Current time IST: ${nowTime}.
Below are captured open messages (JSON). FIRST filter out any accidental non-logistics announcements/updates. THEN create concrete, helpful pairings between drivers/taxis (ride_offer) and people needing rides (ride_need) or items needing transport (equipment).

Data:
${JSON.stringify(serialized, null, 2)}

Write a clean, concise WhatsApp reply strictly in ${targetLang}:
1. If there is a concrete match between a driver/taxi and a passenger/item, start with:
   ${lang === 'en' ? '🤝 *Recommended Connections:*' : '🤝 *חיבורים מומלצים עכשיו:*'}
   Show exact pairings: "*Driver Name* (time/route) ↔ *Requester Name* (item/ride needed) — short actionable reason".
2. Then list remaining open items concisely under short headers (🚗 / 🙋 / 📦) — 1 short line per real item only. Omit any noise/updates.
3. If no real rides or deliveries remain after filtering, say clearly there are no open rides or deliveries right now.
4. End with one short footer line:
   ${lang === 'en' ? `✅ Reply *done* or ✅ on an item to clear it | 🔗 ${portalUrl}` : `✅ לסימון כטופל: Reply על ההודעה עם *טופל* או ✅ | 🔗 ${portalUrl}`}

Keep it compact, warm, scannable, and under 1200 characters. Use WhatsApp bold (*text*).`;

  return await callGeminiFlash(prompt, false);
}

function classifyHamalLogisticsMessage(text) {
  const clean = String(text || '').trim();
  if (isNoiseOrAnnouncementMessage(clean)) return null;

  // Require explicit travel/transport intent (Hebrew + English)
  const hasTravelAction =
    /נוסע|נוסעת|נוסעים|יוצא(?:ת|ים)?\s*(?:ל|מ|בעוד|ב-?\d|עכשיו|היום|מחר)|חוזר(?:ת|ים)?\s*(?:מ|ל|בעוד|ב-?\d|עכשיו|היום|מחר)|טרמפ|הסעה|הסעות|מקום ברכב|מקומות פנויים|מקומות ברכב|יוצא רכב|רכב יוצא|פנוי(?:ה|ים)?\s*להסיע|צריך(?:ה|ים)?\s*(?:הסעה|טרמפ)|מחפש(?:ת|ים)?\s*(?:הסעה|טרמפ)|driving\s+(?:to|from|back)|going\s+(?:to|back)|heading\s+(?:to|from|back)|leaving\s+(?:to|for|from)|returning\s+from|coming\s+back\s+from|need\s+a\s+(?:ride|lift)|looking\s+for\s+a\s+(?:ride|lift)|anyone\s+(?:going|driving|heading|leaving|returning)|offering\s+a\s+ride|spare\s+seats?|seats?\s+available|carpool|shuttle/i.test(
      clean
    );
  const hasHospitalOrArea =
    /ויקטור|victor|victory|מרגאו|מרקגאו|margao|בית חולים|ביה"?ח|ביהח|hospital|פלולם|פאלולם|palolem|אגונדה|agonda|פטנם|patnem|colomb|canacona|משמרת|shift/i.test(
      clean
    ) ||
    hasFuzzyHebrewKeyword(clean, ['ויקטור', 'מרגאו', 'מרקגאו', 'פלולם', 'אגונדה']);

  // Require explicit physical logistics items (Hebrew + English)
  const hasEquipHe =
    /(?:ציוד|שקית|שקיות|תיק|תיקים|אוכל|ארוחה|ארוחות|סיר|קופסא|קופסה|תרופות|תרופה|מטען|בגדים|מגבות|חבילה|משלוח|מפתח|מפתחות)/i.test(
      clean
    ) &&
    /(?:להעביר|להביא|לאסוף|איסוף|לשלוח|צריך|צריכה|מוכן|מוכנה|לויקטור|לבי"?ח|לבית חולים|למשפח|מהבית|מנאור|מגלי|מפאלולם|מפלולם)/i.test(
      clean
    );
  const hasEquipEn =
    /\b(?:equipment|supplies|bag|bags|food|meal|meals|soup|medicine|meds|charger|clothes|towels|package|parcel|delivery|items)\b/i.test(
      clean
    ) &&
    /\b(?:deliver|bring|take|drop\s*off|dropoff|pick\s*up|pickup|send|ready|victor|hospital|margao|family|families|palolem|patnem|agonda)\b/i.test(
      clean
    );
  const hasEquipKeywords = hasEquipHe || hasEquipEn;

  const isRide =
    hasTravelAction &&
    (hasHospitalOrArea || /טרמפ|הסעה|הסעות|מקומות|carpool|shuttle|need a ride|offering a ride|spare seat/i.test(clean));
  if (!isRide && !hasEquipKeywords) return null;

  const isNeedRide =
    /צריך(?:ה|ים)?\s*(?:הסעה|טרמפ|להגיע|לחזור)|מחפש(?:ת|ים)?\s*(?:הסעה|טרמפ|מישהו שנוסע|רכב)|מישהו\s*(?:נוסע|יוצא|חוזר)|יש מישהו ש(?:נוסע|יוצא|חוזר)|מי נוסע|מי יוצא|אפשר טרמפ|need\s+a\s+(?:ride|lift)|looking\s+for\s+a\s+(?:ride|lift)|anyone\s+(?:going|driving|heading|leaving|returning)|can\s+someone\s+drive/i.test(
      clean
    );
  const isOfferRide =
    /(?:אני|אנחנו)\s*(?:נוסע|נוסעת|נוסעים|יוצא|יוצאת|יוצאים|חוזר|חוזרת)|יוצא(?:ת|ים)?\s*(?:ל|מ|בעוד|ב-?\d|עכשיו)|נוסע(?:ת|ים)?\s*(?:ל|מ|בעוד|ב-?\d|עכשיו)|יש\s*(?:לי|לנו)?\s*\d?\s*מקומ|פנוי(?:ה|ים)?\s*להסיע|יוצא רכב|רכב יוצא|(?:i'?m|i am|we'?re|we are)\s+(?:driving|going|heading|leaving|returning)|driving\s+(?:to|from)|offering\s+a\s+ride|spare\s+seats?|seats?\s+available/i.test(
      clean
    );

  let itemType = 'equipment';
  if (hasEquipKeywords && !isOfferRide && !isNeedRide) {
    itemType = 'equipment';
  } else if (isNeedRide) {
    itemType = 'ride_need';
  } else if (isOfferRide || isRide) {
    itemType = 'ride_offer';
  }

  let direction = 'general';
  if (/חזרה|חוזר|חוזרת|חוזרים|מבי"?ח|מויקטור|ממרגאו|ממרקגאו|back\s+from|returning\s+from|from\s+(?:victor|victory|margao|the\s+hospital|hospital)/i.test(clean)) {
    direction = 'from_hospital';
  } else if (
    /ויקטור|victor|victory|מרגאו|מרקגאו|margao|לבי"?ח|לבית חולים|ביהח|to\s+(?:victor|victory|margao|the\s+hospital|hospital)/i.test(clean) ||
    hasFuzzyHebrewKeyword(clean, ['ויקטור', 'מרגאו', 'מרקגאו'])
  ) {
    direction = 'to_hospital';
  }

  const singleLine = clean.replace(/\s+/g, ' ').trim();
  const summary = singleLine.length > 160 ? singleLine.slice(0, 157) + '...' : singleLine;
  return { itemType, direction, summary };
}

function saveHamalLogisticsItem(item) {
  hamalItemsCapturedCount++;

  // Deduplicate: if same sender posts another ride_offer within 3 hours, supersede the old one
  if (item.itemType === 'ride_offer' && item.senderPhone) {
    const threeHoursAgo = item.timestamp - 3 * 3600;
    for (const prev of hamalMemoryItems) {
      if (
        prev.status === 'open' &&
        prev.itemType === 'ride_offer' &&
        prev.senderPhone === item.senderPhone &&
        prev.timestamp >= threeHoursAgo
      ) {
        prev.status = 'superseded';
      }
    }
    if (db) {
      try {
        db.prepare(
          `UPDATE hamal_logistics SET status = 'superseded' WHERE status = 'open' AND item_type = 'ride_offer' AND sender_phone = ? AND timestamp >= ?`
        ).run(item.senderPhone, threeHoursAgo);
      } catch {}
    }
  }

  hamalMemoryItems.push(item);
  if (hamalMemoryItems.length > 400) hamalMemoryItems.shift();

  if (db) {
    try {
      db.prepare(`
        INSERT OR IGNORE INTO hamal_logistics (
          id, group_jid, sender_name, sender_phone, item_type, direction,
          summary, raw_text, status, timestamp, date_str, time_str, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)
      `).run(
        item.id,
        item.groupJid,
        item.senderName,
        item.senderPhone,
        item.itemType,
        item.direction,
        item.summary,
        item.rawText,
        item.timestamp,
        item.dateStr,
        item.timeStr,
        item.createdAt
      );
    } catch (err) {
      console.error('[Hamal SQLite Error]', err.message);
    }
  }
}

function markHamalItemDone(stanzaId) {
  if (!stanzaId) return false;
  let updated = false;
  for (const it of hamalMemoryItems) {
    if (it.id === stanzaId) {
      it.status = 'done';
      updated = true;
    }
  }
  if (db) {
    try {
      const res = db.prepare(`UPDATE hamal_logistics SET status = 'done' WHERE id = ?`).run(stanzaId);
      if (res && res.changes > 0) updated = true;
    } catch (err) {
      console.error('[Hamal SQLite Update Error]', err.message);
    }
  }
  return updated;
}

function getOpenHamalLogisticsItems(hoursBack = 36) {
  const cutoffTs = Math.floor(Date.now() / 1000) - hoursBack * 3600;
  if (db) {
    try {
      return db
        .prepare(
          `SELECT * FROM hamal_logistics WHERE status = 'open' AND timestamp >= ? ORDER BY timestamp DESC LIMIT 40`
        )
        .all(cutoffTs);
    } catch (err) {
      console.error('[Hamal SQLite Query Error]', err.message);
    }
  }
  return hamalMemoryItems
    .filter((i) => i.status === 'open' && i.timestamp >= cutoffTs)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 40);
}

function formatDirectionLabel(dir, lang) {
  if (dir === 'to_hospital' || dir === 'לבי"ח ויקטור / מרגאו') {
    return lang === 'en' ? ' [To Victor Hospital / Margao]' : ' [לבי"ח ויקטור / מרגאו]';
  }
  if (dir === 'from_hospital' || dir === 'חזרה מבי"ח ויקטור / מרגאו') {
    return lang === 'en' ? ' [Back from Victor Hospital]' : ' [חזרה מבי"ח ויקטור / מרגאו]';
  }
  return '';
}

function buildHamalLogisticsReply(currentGroupJid, isTestGroup, lang = 'he') {
  const allItems = getOpenHamalLogisticsItems(36);
  // Isolate test group items so tests NEVER pollute real Hamal / Support lists
  const items = allItems.filter((it) => {
    const gJid = it.group_jid || it.groupJid || '';
    const gName = hamalSupportGroups.get(gJid) || '';
    const itemIsTest = isTestGroupName(gName);
    return isTestGroup ? gJid === currentGroupJid : !itemIsTest;
  });
  const ridesOffer = items.filter((i) => (i.item_type || i.itemType) === 'ride_offer');
  const ridesNeed = items.filter((i) => (i.item_type || i.itemType) === 'ride_need');
  const equipment = items.filter((i) => (i.item_type || i.itemType) === 'equipment');

  const nowTime = new Date().toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  if (lang === 'en') {
    if (items.length === 0) {
      return [
        `📋 *Rides & Logistics Summary — Miller-Lahav Support* (${nowTime})`,
        ``,
        `There are currently no open rides or delivery requests from the last 36 hours.`,
        `Post here if you're driving to/from Victor Hospital (Margao), need a ride, or have supplies/food to send — I'll track it automatically.`,
      ].join('\n');
    }

    const fmtEn = (list) =>
      list.map((it) => {
        const who = it.sender_name || it.senderName || it.sender_phone || it.senderPhone || 'Member';
        const hhmm = String(it.time_str || it.timeStr || '').slice(0, 5);
        const dir = formatDirectionLabel(it.direction, 'en');
        return `• *${who}* (${hhmm})${dir}: ${it.summary}`;
      });

    const lines = [
      `📋 *Rides & Logistics Summary — Miller-Lahav Support*`,
      `🕒 Updated ${nowTime} IST (last 36 hours)`,
      `━━━━━━━━━━━━━━━━━━━━`,
    ];
    if (ridesOffer.length > 0) lines.push(``, `🚗 *Drivers / Rides (Victor Hospital / Margao):*`, ...fmtEn(ridesOffer));
    if (ridesNeed.length > 0) lines.push(``, `🙋 *Looking for a Ride:*`, ...fmtEn(ridesNeed));
    if (equipment.length > 0) lines.push(``, `📦 *Supplies / Food / Deliveries:*`, ...fmtEn(equipment));
    if (ridesOffer.length > 0 && (ridesNeed.length > 0 || equipment.length > 0)) {
      lines.push(
        ``,
        `💡 *Match Tip:* *${ridesOffer.length}* ride(s) and *${ridesNeed.length + equipment.length}* ride/delivery request(s) are open — great chance to coordinate!`
      );
    }
    lines.push(
      ``,
      `────────────────────`,
      `✅ To clear a handled item: Reply to the original message with *done* or ✅.`,
      `🔗 Support Portal: https://hamal-goa.pages.dev/?lang=en`
    );
    return lines.join('\n');
  }

  if (items.length === 0) {
    return [
      `📋 *ריכוז נסיעות וציוד – חמ"ל ומערך תמיכה להב-מילר* (${nowTime})`,
      ``,
      `אין כרגע דרישות פתוחות להסעות או ציוד ב-36 השעות האחרונות.`,
      `כתבו בקבוצה אם אתם נוסעים לויקטור/מרגאו, צריכים טרמפ או יש ציוד להעביר — וארכז הכל אוטומטית.`,
    ].join('\n');
  }

  const fmt = (list) =>
    list.map((it) => {
      const who = it.sender_name || it.senderName || it.sender_phone || it.senderPhone || 'חבר קהילה';
      const hhmm = String(it.time_str || it.timeStr || '').slice(0, 5);
      const dir = formatDirectionLabel(it.direction, 'he');
      return `• *${who}* (${hhmm})${dir}: ${it.summary}`;
    });

  const lines = [
    `📋 *ריכוז נסיעות וציוד לוגיסטי – חמ"ל ומערך תמיכה*`,
    `🕒 מעודכן לשעה ${nowTime} (36 שעות אחרונות)`,
    `━━━━━━━━━━━━━━━━━━━━`,
  ];

  if (ridesOffer.length > 0) {
    lines.push(``, `🚗 *נוסעים / רכבים (ביה"ח ויקטור / מרגאו):*`, ...fmt(ridesOffer));
  }
  if (ridesNeed.length > 0) {
    lines.push(``, `🙋 *מבקשים הסעה / טרמפ:*`, ...fmt(ridesNeed));
  }
  if (equipment.length > 0) {
    lines.push(``, `📦 *ציוד / אוכל / משלוחים להעברה למשפחות:*`, ...fmt(equipment));
  }

  if (ridesOffer.length > 0 && (ridesNeed.length > 0 || equipment.length > 0)) {
    lines.push(
      ``,
      `💡 *הצעת חיבור:* יש כרגע *${ridesOffer.length}* רכבים/נוסעים ו-*${ridesNeed.length + equipment.length}* בקשות טרמפ/ציוד פתוחות — מומלץ לתאם חיבור ביניהם!`
    );
  }

  lines.push(
    ``,
    `────────────────────`,
    `✅ לסימון בקשה כטופלה: השיבו (Reply) על ההודעה המקורית עם *טופל* או ✅.`,
    `🔗 פורטל: https://hamal-goa.pages.dev`
  );

  return lines.join('\n');
}

async function fetchHamalSheetAdminData() {
  if (!HAMAL_SHEETS_API_URL) return null;
  try {
    const res = await fetch(
      `${HAMAL_SHEETS_API_URL}?action=adminData&key=${encodeURIComponent(HAMAL_ADMIN_KEY)}`,
      { method: 'GET', redirect: 'follow' }
    );
    const json = await res.json().catch(() => null);
    return json && json.ok && json.sheets ? json.sheets : null;
  } catch (err) {
    console.warn('[Hamal Sheets Fetch Error]', err.message);
    return null;
  }
}

async function addHamalTaskToSheet(title, owner) {
  if (!HAMAL_SHEETS_API_URL) return { ok: false };
  try {
    const res = await fetch(HAMAL_SHEETS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'addTask',
        key: HAMAL_ADMIN_KEY,
        title,
        priority: 'גבוהה',
        owner: owner || '',
        notes: 'נוסף מהוואטסאפ ע"י בוט החמ"ל',
      }),
    });
    return await res.json().catch(() => ({ ok: false }));
  } catch (err) {
    console.warn('[Hamal Add Task Error]', err.message);
    return { ok: false };
  }
}

async function handleHamalBotCommand(msg, text, senderName, isInternalHamal, remoteJid, isTestGroup) {
  const clean = String(text || '')
    .replace(/@\d+/g, '')
    .replace(/@wado/gi, '')
    .replace(/@spendly\s*bot/gi, '')
    .replace(/וואדו/g, '')
    .trim();

  const grpName = hamalSupportGroups.get(remoteJid) || '';
  const lang = detectReplyLanguage(clean, grpName);

  // In PUBLIC support group ("Miller-Lahav General Support Network"):
  // Strictly logistics/rides to & from Victor Hospital (Margao) ONLY — no internal Hamal commands, no chitchat!
  if (!isInternalHamal) {
    if (/(?:^|\s)(?:!)?(?:מיקום|כתובת|איפה ויקטור|location|address|map|maps)(?:!)?(?:$|\s|[?.])/i.test(clean)) {
      return lang === 'en'
        ? `📍 *Victor Hospital (Margao):* https://maps.google.com/?q=Victor+Hospital+Margao+Goa`
        : `📍 *בי"ח ויקטור (מרגאו):* https://maps.google.com/?q=Victor+Hospital+Margao+Goa`;
    }
    if (
      clean === '' ||
      /(?:רשימה|הסעות|נסיעות|ציוד|לוגיסטיקה|טרמפ|ויקטור|מרגאו|מרקגאו|דרישות|נוסע|יוצא|list|rides|ride|shuttle|car|driver|equipment|supplies|food|delivery|logistics|victor|margao|hospital|driving|going|anyone)/i.test(
        clean
      )
    ) {
      return await buildSmartLogisticsReply(remoteJid, isTestGroup, lang);
    }
    return null;
  }

  // Extract quoted message text if the user replied to a message while tagging the bot
  const quotedMsg = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const quotedText = (
    quotedMsg?.conversation ||
    quotedMsg?.extendedTextMessage?.text ||
    quotedMsg?.imageMessage?.caption ||
    ''
  ).trim();

  // 1. Natural action/save request (Internal Hamal / Test only)
  const isSaveRequest = /^(?:!)?(?:משימה|תוסיף|הוסיף|הוסף|תשמור|שמור|תרשום|רשום|תעדכן|עדכן|לשמור|להוסיף|add|save|task|note|log)(?:$|[\s.,!?:;-])/i.test(
    clean
  );
  if (isSaveRequest) {
    const cleanAction = clean.replace(/^(?:!)?(?:משימה(?:\s+חדשה)?|task)[:\s-]*/i, '').trim() || clean;
    const fullRecord = quotedText
      ? `${cleanAction} | Ref: ${quotedText.replace(/\s+/g, ' ').slice(0, 220)}`
      : cleanAction;
    const res = await addHamalTaskToSheet(fullRecord, senderName);
    const shortDesc = cleanAction.length > 90 ? cleanAction.slice(0, 87) + '...' : cleanAction;
    if (res && res.ok) {
      return lang === 'en'
        ? `Got it ✅ Saved to the Hamal sheet (#${res.id || ''}): ${shortDesc}`
        : `קיבלתי ✅ ${shortDesc} — נשמר במאגר החמ"ל (#${res.id || ''}).`;
    }
    return lang === 'en' ? `Got it ✅ Noted: ${shortDesc}` : `קיבלתי ✅ רשמתי אצלי: ${shortDesc}`;
  }

  // 2. List open tasks from Google Sheets
  if (/(?:^|\s)(?:!)?(?:משימות|tasks)(?:!)?(?:$|\s|[?.])/i.test(clean)) {
    const sheets = await fetchHamalSheetAdminData();
    if (!sheets) {
      return lang === 'en' ? `⚠️ Could not fetch tasks from the sheet right now.` : `⚠️ לא הצלחתי למשוך משימות מהגיליון כרגע.`;
    }
    const openTasks = (sheets.tasks || []).filter((r) => String(r[1] || '') !== 'בוצע');
    if (openTasks.length === 0) {
      return lang === 'en' ? `✅ No open tasks in the Hamal sheet right now.` : `✅ אין כרגע משימות פתוחות בגיליון החמ"ל.`;
    }
    const list = openTasks.map((r) => `• *#${r[0]}* [${r[1] || 'פתוח'}] ${r[3]}${r[4] ? ` (${r[4]})` : ''}`);
    const head = lang === 'en' ? `✅ *Open Hamal Tasks (${openTasks.length}):*` : `✅ *משימות פתוחות (${openTasks.length}):*`;
    return [head, ...list].join('\n');
  }

  // 3. Live Hamal KPI status from Google Sheets
  if (/(?:^|\s)(?:!)?(?:סטטוס|status)(?:!)?(?:$|\s|[?.])/i.test(clean)) {
    const sheets = await fetchHamalSheetAdminData();
    if (!sheets) {
      return lang === 'en' ? `⚠️ Could not fetch live status right now.` : `⚠️ לא הצלחתי למשוך תמונת מצב מהגיליון כרגע.`;
    }
    const openTasks = (sheets.tasks || []).filter((r) => String(r[1] || '') !== 'בוצע').length;
    const openLogistics = getOpenHamalLogisticsItems(36).length;
    if (lang === 'en') {
      return [
        `📊 *Goa Hamal Live Status:*`,
        `🩸 Blood/Rides: *${(sheets.blood || []).length}* | 🏥 Shifts: *${(sheets.visits || []).length}* | 🚗 Cars: *${(sheets.vehicles || []).length}* | 🍲 Food: *${(sheets.food || []).length}* | 📦 Open Logistics: *${openLogistics}* | ✅ Tasks: *${openTasks}*`,
      ].join('\n');
    }
    return [
      `📊 *סטטוס חמ"ל גואה:*`,
      `🩸 דם/הסעות: *${(sheets.blood || []).length}* | 🏥 משמרות: *${(sheets.visits || []).length}* | 🚗 רכבים: *${(sheets.vehicles || []).length}* | 🍲 אוכל: *${(sheets.food || []).length}* | 📦 לוגיסטיקה פתוחה: *${openLogistics}* | ✅ משימות: *${openTasks}*`,
    ].join('\n');
  }

  // 4. Quick Hospital Location / Info
  if (/(?:^|\s)(?:!)?(?:מיקום|כתובת|איפה ויקטור|location|address|map|maps)(?:!)?(?:$|\s|[?.])/i.test(clean)) {
    return lang === 'en'
      ? `📍 *Victor Hospital (Margao):* https://maps.google.com/?q=Victor+Hospital+Margao+Goa`
      : `📍 *בי"ח ויקטור (מרגאו):* https://maps.google.com/?q=Victor+Hospital+Margao+Goa`;
  }

  // 5. Explicit logistics list request OR natural ride/equipment question (HE + EN)
  if (
    clean === '' ||
    /(?:רשימה|הסעות|נסיעות|ציוד|לוגיסטיקה|טרמפ|דרישות|ויקטור|מרגאו|מרקגאו|נוסע|נוסעת|יוצא|יוצאת|list|rides|ride|shuttle|supplies|equipment|logistics|victor|margao|hospital|driving|going|anyone)/i.test(
      clean
    )
  ) {
    return await buildSmartLogisticsReply(remoteJid, isTestGroup, lang);
  }

  // 6. Any other natural tagged message in internal Hamal -> concise 1-line ack
  const shortAck = clean.length > 80 ? clean.slice(0, 77) + '...' : clean;
  return lang === 'en'
    ? `Got it ✅ (${shortAck}). Tag me with *list* for open rides & deliveries.`
    : `קיבלתי ✅ (${shortAck}). לרשימת הסעות וציוד כתבו *@הבוט רשימה*.`;
}

async function buildSmartLogisticsReply(currentGroupJid, isTestGroup, lang = 'he') {
  const allItems = getOpenHamalLogisticsItems(36);
  const items = allItems.filter((it) => {
    const gJid = it.group_jid || it.groupJid || '';
    const gName = hamalSupportGroups.get(gJid) || '';
    const itemIsTest = isTestGroupName(gName);
    return isTestGroup ? gJid === currentGroupJid : !itemIsTest;
  });

  if (GEMINI_API_KEY && items.length > 0) {
    const aiReply = await aiBuildHamalMatchesReply(items, lang);
    if (aiReply) return aiReply;
  }
  return buildHamalLogisticsReply(currentGroupJid, isTestGroup, lang);
}

async function handleHamalGroupMessage(sock, msg, remoteJid, text) {
  const senderJid = msg.key.participant || msg.participant || remoteJid;
  const senderPhone = senderJid.split('@')[0];
  const senderName = msg.pushName || senderPhone;
  const timestamp = Number(msg.messageTimestamp || Math.floor(Date.now() / 1000));
  const dateObj = new Date(timestamp * 1000);
  const dateStr = dateObj.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const timeStr = dateObj.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' });
  const grpName = hamalSupportGroups.get(remoteJid) || 'קבוצת חמ"ל';

  // 1. Check if replying to an earlier logistics item with "טופל" / "done" / ✅
  const quotedId = msg.message?.extendedTextMessage?.contextInfo?.stanzaId || '';
  if (quotedId && /^(?:טופל|נלקח|נאסף|בוצע|סגור|הגיע|הועבר|נמסר|done|taken|picked up|✅|👍)/i.test(text)) {
    const marked = markHamalItemDone(quotedId);
    if (marked) {
      console.log(`✅ [Hamal Bot] Marked logistics item ${quotedId} as DONE by ${senderName}`);
    }
    return;
  }

  // 2. Check if someone tagged/mentioned the bot
  const isMentioned = isBotMentionedInGroup(msg, text);
  const textWithoutMention = String(text || '')
    .replace(/@\d+/g, '')
    .replace(/@wado/gi, '')
    .replace(/וואדו/g, '')
    .trim();

  // If message contains a logistics ride/equipment item (even if bot was tagged in the same message!), save it first
  const isExplicitCommand = /^(?:!)?(?:רשימה|הסעות|ציוד|לוגיסטיקה|נסיעות|משימות|משימה|סטטוס|מיקום|כתובת|איפה ויקטור|תוסיף|תשמור|תרשום)(?:!)?(?:$|[\s.,!?:;-])/i.test(
    textWithoutMention
  );
  const parsed = !isExplicitCommand ? await aiClassifyHamalMessage(textWithoutMention || text, senderName) : null;
  if (parsed) {
    saveHamalLogisticsItem({
      id: msg.key.id || `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      groupJid: remoteJid,
      senderName,
      senderPhone,
      itemType: parsed.itemType,
      direction: parsed.direction,
      summary: parsed.summary,
      rawText: text,
      status: 'open',
      timestamp,
      dateStr,
      timeStr,
      createdAt: new Date().toISOString(),
    });
    console.log(
      `🚑 [Hamal Logistics] Captured [${parsed.itemType}] in "${grpName}" from ${senderName}: ${parsed.summary.slice(0, 60)}`
    );
  }

  if (isMentioned) {
    const isInternal = isInternalHamalGroupName(grpName);
    const isTest = isTestGroupName(grpName);
    const nowMs = Date.now();
    const groupCooldown = isTest ? 2000 : isInternal ? INTERNAL_HAMAL_GROUP_COOLDOWN_MS : PUBLIC_SUPPORT_GROUP_COOLDOWN_MS;
    const userKey = `${remoteJid}:${senderPhone}`;

    // Strict silent anti-spam cooldown: ignore repeated tags without sending any error/spam message
    if (nowMs - (lastGroupReplyAt.get(remoteJid) || 0) < groupCooldown) {
      console.log(`🛡️ [Anti-Spam] Suppressed reply in "${grpName}" (group cooldown active)`);
      return;
    }
    if (!isInternal && nowMs - (lastUserReplyAt.get(userKey) || 0) < PUBLIC_SUPPORT_USER_COOLDOWN_MS) {
      console.log(`🛡️ [Anti-Spam] Suppressed reply to ${senderName} in "${grpName}" (user cooldown active)`);
      return;
    }

    const replyText = await handleHamalBotCommand(msg, text, senderName, isInternal, remoteJid, isTest);
    if (!replyText) return;

    lastGroupReplyAt.set(remoteJid, nowMs);
    lastUserReplyAt.set(userKey, nowMs);

    try {
      await sock.sendMessage(remoteJid, { text: replyText }, { quoted: msg });
      hamalRepliesSentCount++;
      console.log(`🚑 [Hamal Bot] Replied to ${senderName} in "${grpName}" (internal=${isInternal})`);
    } catch (err) {
      console.error('[Hamal Bot] Failed to send reply:', err.message);
    }
  }
}

// Built-in HTTP Server
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  // 1. Health & Status
  if (req.method === 'GET' && (pathname === '/' || pathname === '/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    const uptimeSec = Math.floor((Date.now() - startTime) / 1000);
    return res.end(
      JSON.stringify(
        {
          service: 'WADO / LUZ Goa Community WhatsApp Daemon',
          status: 'online',
          whatsappConnection: connectionStatus,
          resolvedWaVersion: resolvedWaVersionStr,
          connectedAccount: activeUser?.id || null,
          totalMessagesCaptured,
          stats: {
            bookingsDispatchedCount,
            radarHitsCount,
            discoveryHitsCount,
            queuedAlertsCount: pendingGroupAlerts.length,
            pendingDiscoveryQueueCount: pendingDiscoveryQueue.length,
          },
          discoveryBatchConfig: {
            batchMaxItems: DISCOVERY_BATCH_MAX_ITEMS,
            maxWaitMinutes: Math.round(DISCOVERY_BATCH_MAX_WAIT_MS / 60000),
            pendingCount: pendingDiscoveryQueue.length,
            lastFlushIST: new Date(lastDiscoveryFlushTime).toLocaleTimeString('en-GB', {
              timeZone: 'Asia/Kolkata',
            }),
          },
          rules: {
            wadoAlertsPaused: WADO_ALERTS_PAUSED,
            hamalEmergencyMode: true,
            aiLogisticsEnabled: Boolean(GEMINI_API_KEY),
            aiModel: GEMINI_API_KEY ? GEMINI_MODEL : 'regex_fallback',
            hamalSupportGroups: Array.from(hamalSupportGroups.entries()).map(([jid, name]) => `${name} (${jid})`),
            hamalItemsCapturedCount,
            hamalRepliesSentCount,
            quietHoursIST: '22:00-08:00',
            isCurrentlyQuietHours: isQuietHoursIST(),
            humanInTheLoopReplyRadar: true,
            preOnboardingProviderGuard: true,
            excludedGroupsCount: EXCLUDED_GROUPS.size,
          },
          alertChannels: {
            bookingsAndSignups: WADO_BOOKINGS_GROUP_JID,
            replyRadar: WADO_REPLY_RADAR_GROUP_JID,
            discoveryAndModeration: WADO_DISCOVERY_GROUP_JID,
            legacyOperations: WADO_OPERATIONS_GROUP_JID,
          },
          uptimeSeconds: uptimeSec,
          uptimeFormatted: `${Math.floor(uptimeSec / 3600)}h ${Math.floor((uptimeSec % 3600) / 60)}m ${uptimeSec % 60}s`,
          serverTimeIST: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata' }),
          groupsMonitored: Object.values(TARGET_GROUPS).map((g) => g.name),
        },
        null,
        2
      )
    );
  }

  // 1b. Hamal Emergency Logistics Endpoint
  if (req.method === 'GET' && pathname === '/hamal/logistics') {
    const items = getOpenHamalLogisticsItems(48);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(
      JSON.stringify(
        {
          ok: true,
          groups: Array.from(hamalSupportGroups.entries()).map(([jid, name]) => ({ jid, name })),
          wadoAlertsPaused: WADO_ALERTS_PAUSED,
          count: items.length,
          items,
        },
        null,
        2
      )
    );
  }

  // 2. Summary Endpoint
  if (pathname === '/summary' || pathname === '/summary.json') {
    const qDate =
      urlObj.searchParams.get('date') ||
      new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const qGroup = (urlObj.searchParams.get('group') || 'all').toLowerCase();
    const isJson = pathname.endsWith('.json') || urlObj.searchParams.get('format') === 'json';

    const msgs = getMessagesForDate(qDate);
    const filtered = msgs.filter((m) => {
      const gName = m.group_name || m.groupName || '';
      if (qGroup === 'all') return true;
      if (qGroup === 'hebrew' || qGroup === 'israel') return gName.includes('הקהילה');
      if (qGroup === 'rentals' || qGroup === 'housing') return gName.includes('House Hunt');
      if (qGroup === 'kids' || qGroup === 'parents') return gName.includes('Parents');
      return true;
    });

    if (isJson) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ date: qDate, total: filtered.length, messages: filtered }, null, 2));
    }

    // HTML digest view
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(`
      <!DOCTYPE html>
      <html dir="rtl" lang="he">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>LUZ Goa — סיכום יומי (${qDate})</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; background: #0e1e17; color: #FAF6EE; margin: 0; padding: 20px; }
          .container { max-width: 760px; margin: 0 auto; }
          .header { background: #163024; border: 1px solid #234c38; border-radius: 16px; padding: 24px; margin-bottom: 24px; }
          h1 { color: #84cc16; margin: 0 0 8px 0; font-size: 24px; }
          .meta { color: #9abfb0; font-size: 14px; }
          .card { background: #183327; border: 1px solid #244b39; border-radius: 14px; padding: 18px; margin-bottom: 16px; }
          .badge { display: inline-block; background: #234c38; color: #84cc16; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: bold; margin-bottom: 8px; }
          .sender { font-weight: bold; color: #FAF6EE; margin-bottom: 4px; }
          .text { color: #d1e3da; line-height: 1.6; font-size: 15px; white-space: pre-wrap; }
          .tag { background: #0e1e17; padding: 2px 8px; border-radius: 6px; font-size: 12px; color: #84cc16; margin-left: 6px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🌴 סיכום יומי — קהילות דרום גואה</h1>
            <div class="meta">תאריך: ${qDate} | סה"כ הודעות שנקלטו: ${filtered.length} | סטטוס: מחובר 24/7</div>
          </div>
          ${
            filtered.length === 0
              ? '<div class="card"><p>⏳ עדיין לא נקלטו הודעות לתאריך זה. המאזין פעיל ברקע ומוכן לקלוט.</p></div>'
              : filtered
                  .map(
                    (m) => `
              <div class="card">
                <span class="badge">${m.category ? m.category.toUpperCase() : 'COMMUNITY'}</span>
                <span class="tag">${m.group_name || m.groupName}</span>
                ${m.area ? `<span class="tag">${m.area}</span>` : ''}
                ${m.price_info || m.priceInfo ? `<span class="tag">${m.price_info || m.priceInfo}</span>` : ''}
                <div class="sender">${m.sender_name || m.senderName || m.sender_phone || m.senderPhone} <span style="font-size:12px;color:#9abfb0;">(${m.time_str || m.timeStr})</span></div>
                <div class="text">${m.text || ''}</div>
              </div>
            `
                  )
                  .join('')
          }
        </div>
      </body>
      </html>
    `);
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (
    req.method === 'POST' &&
    (pathname === '/webhook/booking' || pathname === '/webhook/signup' || pathname === '/')
  ) {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 100000) req.destroy();
    });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        if (pathname === '/webhook/signup' && !payload.type) {
          payload.type = 'signup';
        }
        const result = await dispatchWadoBookingAlert(payload);
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(400, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/webhook/daily-digest') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 20000) req.destroy();
    });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        const result = await dispatchDailyDigestToOps(payload.date);
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(400, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  if (
    (req.method === 'POST' || req.method === 'GET') &&
    pathname === '/webhook/discovery-flush'
  ) {
    flushDiscoveryQueue('manual_trigger')
      .then((resData) => {
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(JSON.stringify(resData));
      })
      .catch((err) => {
        res.writeHead(500, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

// ============================================================================
// DAILY COMMUNITY DIGEST HOOK -> Sends ONLY to WADO Ops (NEVER Community Groups)
// ============================================================================
let lastDigestDateSent = '';

function buildDailyDigestHook(targetDateStr) {
  const dateStr =
    targetDateStr || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const msgs = getMessagesForDate(dateStr);

  const pickTop = (cat, limit = 3) =>
    msgs
      .filter((m) => m.category === cat && (m.text || '').trim().length > 20)
      .slice(-limit)
      .map((m) => {
        const clean = (m.text || '').replace(/\s+/g, ' ').trim();
        const snippet = clean.length > 90 ? clean.slice(0, 87) + '...' : clean;
        const areaTag = m.area && m.area !== 'South Goa' ? ` (${m.area})` : '';
        return `• ${snippet}${areaTag}`;
      });

  const eventsList = pickTop('events_workshops', 3);
  const housingList = pickTop('housing', 3);
  const kidsList = pickTop('kids_family', 2);

  const headerMsg = [
    `📊 *WADO Daily Community Digest Hook — ${dateStr}*`,
    `Captured *${msgs.length}* community messages today across 6 South Goa groups.`,
    ``,
    `👇 *Ready-to-forward digest draft below (sent ONLY to WADO Ops — never auto-posted to community groups):*`,
  ].join('\n');

  const hookLines = [`🌴 *Today in South Goa — WADO Daily Pulse* 🌴`, ``];

  if (eventsList.length > 0) {
    hookLines.push(`🧘 *Events & Workshops:*`, ...eventsList, ``);
  }
  if (housingList.length > 0) {
    hookLines.push(`🏠 *Stays & Rentals:*`, ...housingList, ``);
  }
  if (kidsList.length > 0) {
    hookLines.push(`👨‍👩‍👧 *Kids & Families:*`, ...kidsList, ``);
  }
  if (eventsList.length === 0 && housingList.length === 0 && kidsList.length === 0) {
    hookLines.push(
      `✨ *Live Events, Verified Businesses & Homes in Patnem, Palolem, Colomb & Agonda*`,
      ``
    );
  }

  hookLines.push(
    `🔗 *Full live board, direct contacts & self-booking:*`,
    `https://www.wado.world`
  );

  return { dateStr, totalCaptured: msgs.length, headerMsg, digestDraft: hookLines.join('\n') };
}

async function dispatchDailyDigestToOps(targetDateStr) {
  if (WADO_ALERTS_PAUSED) {
    return { ok: true, paused: true, reason: 'wado_alerts_paused_hamal_mode' };
  }
  const digest = buildDailyDigestHook(targetDateStr);
  await sendOrQueueGroupAlert({
    groupJid: WADO_OPERATIONS_GROUP_JID,
    recipientName: 'Wado - operations',
    messages: [digest.headerMsg, digest.digestDraft],
  });
  return {
    ok: true,
    sentTo: 'Wado - operations',
    dateStr: digest.dateStr,
    totalCaptured: digest.totalCaptured,
  };
}

// Auto-trigger Scheduled Tasks (Ops Daily Digest + Discovery Queue Flush)
setInterval(() => {
  const nowIstDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const nowIstTime = new Date().toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  // 1. Daily Digest to WADO Ops at 18:30 IST (never to community groups)
  if (nowIstTime === '18:30' && lastDigestDateSent !== nowIstDate) {
    lastDigestDateSent = nowIstDate;
    void dispatchDailyDigestToOps(nowIstDate);
  }

  // 2. Scheduled Discovery Batches (08:30 morning flush, 11:30, 15:30, 19:30 IST)
  const scheduledDiscoveryTimes = ['08:30', '11:30', '15:30', '19:30'];
  const currentSlotKey = `${nowIstDate}_${nowIstTime}`;
  if (
    scheduledDiscoveryTimes.includes(nowIstTime) &&
    lastDiscoveryScheduledSlot !== currentSlotKey &&
    pendingDiscoveryQueue.length > 0 &&
    !isQuietHoursIST()
  ) {
    lastDiscoveryScheduledSlot = currentSlotKey;
    void flushDiscoveryQueue(`scheduled_${nowIstTime}`);
  }

  // 3. Max Wait Timeout: flush if items have been waiting >= DISCOVERY_BATCH_MAX_WAIT_MS
  if (
    pendingDiscoveryQueue.length > 0 &&
    Date.now() - lastDiscoveryFlushTime >= DISCOVERY_BATCH_MAX_WAIT_MS &&
    !isQuietHoursIST()
  ) {
    void flushDiscoveryQueue('max_wait_timeout');
  }
}, 45 * 1000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[HTTP Server] Health & Summary API listening on http://0.0.0.0:${PORT}`);
});

let reconnectAttempts = 0;

async function startDaemon() {
  console.log('============================================================');
  console.log('🌴 WADO / LUZ Goa Community WhatsApp Daemon (Starting...)');
  console.log('Target Groups Monitored:');
  Object.entries(TARGET_GROUPS).forEach(([jid, g]) => {
    console.log(`  - [${g.shortName}] ${g.name} (${jid})`);
  });
  console.log(`Alert Channel 1 (Bookings & Signups): ${WADO_BOOKINGS_GROUP_JID}`);
  console.log(`Alert Channel 2 (Reply Radar):        ${WADO_REPLY_RADAR_GROUP_JID}`);
  console.log(`Alert Channel 3 (Discovery & Mod):    ${WADO_DISCOVERY_GROUP_JID}`);
  console.log(`Excluded Groups (${EXCLUDED_GROUPS.size}): Youth center parents + WADO ops groups`);
  console.log('============================================================');

  void hydrateMessagesFromSheets();

  const sessionDir = resolveSessionDir();
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

  let waVersion;
  try {
    // Prefer fetchLatestBaileysVersion (matches auth-luz-whatsapp.cjs & avoids 405 from unsupported WA Web beta versions).
    // On odd reconnect attempts after 405, omit version to let Baileys use its bundled default.
    if (reconnectAttempts % 2 === 0 && typeof fetchLatestBaileysVersion === 'function') {
      const latest = await fetchLatestBaileysVersion();
      if (latest?.version) waVersion = latest.version;
    } else if (reconnectAttempts % 3 === 1 && typeof fetchLatestWaWebVersion === 'function') {
      const latest = await fetchLatestWaWebVersion();
      if (latest?.version) waVersion = latest.version;
    }
    resolvedWaVersionStr = waVersion ? waVersion.join('.') : 'bundled_default';
    console.log(`[Baileys] Using WA version: ${resolvedWaVersionStr} (attempt #${reconnectAttempts})`);
  } catch (err) {
    console.warn('[Baileys] Dynamic WA version fetch failed, using bundled default:', err.message);
  }

  const sock = makeWASocket({
    ...(waVersion ? { version: waVersion } : {}),
    auth: state,
    logger: {
      level: 'silent',
      trace: () => {},
      debug: () => {},
      info: () => {},
      warn: () => {},
      error: () => {},
      child: () => ({ trace: () => {}, debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }),
    },
    printQRInTerminal: false,
    browser: ['LUZ Goa Platform', 'Chrome', '124.0.0'],
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 25000,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      connectionStatus = 'waiting_qr_scan';
      console.log('⚠️ [WhatsApp] Creds not recognized or expired, QR code generated.');
    }
    if (connection === 'open') {
      reconnectAttempts = 0;
      connectionStatus = 'connected';
      activeUser = sock.user;
      activeSock = sock;
      console.log(`\n✅ [WhatsApp Daemon Online] Connected as: ${sock.user?.id || 'LUZ Session'}`);
      console.log(`🚑 [Hamal Mode] WADO promo/vendor alerts paused: ${WADO_ALERTS_PAUSED}`);
      void discoverHamalGroupOnConnect(sock);
      if (!WADO_ALERTS_PAUSED) {
        void flushPendingAlerts();
      }
    } else if (connection === 'close') {
      activeSock = null;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      connectionStatus = shouldReconnect ? `reconnecting_${statusCode || 'err'}` : 'logged_out';
      console.log(`⚠️ Connection closed. Status: ${statusCode}. Reconnecting: ${shouldReconnect}`);
      if (shouldReconnect) {
        reconnectAttempts++;
        const delay = Math.min(30000, 3000 * reconnectAttempts);
        console.log(`[Daemon] Waiting ${delay / 1000}s before reconnect attempt #${reconnectAttempts}...`);
        setTimeout(startDaemon, delay);
      } else {
        console.error('❌ Logged out from WhatsApp. Re-authentication required.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      if (!msg || !msg.key) continue;
      if (msg.key.fromMe) continue;
      const remoteJid = msg.key.remoteJid || '';

      if (!remoteJid.endsWith('@g.us') || EXCLUDED_GROUPS.has(remoteJid)) continue;

      let text = '';
      let mediaType = 'text';

      if (msg.message?.conversation) {
        text = msg.message.conversation;
      } else if (msg.message?.extendedTextMessage?.text) {
        text = msg.message.extendedTextMessage.text;
      } else if (msg.message?.imageMessage?.caption) {
        text = msg.message.imageMessage.caption;
        mediaType = 'image';
      } else if (msg.message?.videoMessage?.caption) {
        text = msg.message.videoMessage.caption;
        mediaType = 'video';
      } else if (msg.message?.documentMessage?.caption) {
        text = msg.message.documentMessage.caption;
        mediaType = 'document';
      } else if (msg.message?.stickerMessage) {
        mediaType = 'sticker';
      }

      text = (text || '').trim();
      if (!text && mediaType === 'text') continue;

      // Priority: Hamal Emergency Support Group ("מערך תמיכה גללי מילר-להב")
      if (await isHamalSupportGroup(sock, remoteJid)) {
        if (text) {
          await handleHamalGroupMessage(sock, msg, remoteJid, text);
        }
        continue;
      }

      const targetConfig = TARGET_GROUPS[remoteJid];
      if (!targetConfig) continue;

      const senderJid = msg.key.participant || msg.participant || remoteJid;
      const senderPhone = senderJid.split('@')[0];
      const senderName = msg.pushName || '';
      const timestamp = Number(msg.messageTimestamp || Math.floor(Date.now() / 1000));

      recordMessage({
        id: msg.key.id,
        groupJid: remoteJid,
        groupName: targetConfig.name,
        senderJid,
        senderPhone,
        senderName,
        timestamp,
        text,
        mediaType,
      });
    }
  });
}

process.on('SIGINT', () => {
  console.log('\n[Daemon] Gracefully shutting down...');
  if (db) {
    try { db.close(); } catch (e) {}
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n[Daemon] Terminating...');
  if (db) {
    try { db.close(); } catch (e) {}
  }
  process.exit(0);
});

startDaemon().catch((err) => {
  console.error('[Daemon Fatal Error]', err);
  process.exit(1);
});
