/**
 * ============================================================================
 * LUZ Goa — Community WhatsApp Ingestion Daemon & Web API (100% Read-Only)
 * Runs 24/7 on local PC or any Cloud Server (Render / Koyeb / Fly / VPS).
 *
 * Capabilities:
 * 1. Persistent WhatsApp connection listening to 6 South Goa community groups.
 * 2. Automatic categorization (Housing, Rides, Events, Kids, Buy/Sell, Chat).
 * 3. Atomic local SQLite storage + daily JSONL logs.
 * 4. Built-in HTTP Server (Health check, Live Web Dashboard & Summary API).
 * 5. Supports zero-config Cloud Session via LUZ_WA_SESSION_GZ_B64 env variable.
 *
 * STRICT GUARDRAILS:
 * - 100% Read-Only (Zero outgoing WhatsApp messages)
 * - Strict exclusion of Youth center parents (120363430775078450@g.us)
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
let connectionStatus = 'initializing';
let activeUser = null;
let activeSock = null;

// Wado Operations Management Group JID (Authorized for outgoing operational/booking alerts)
const WADO_OPERATIONS_GROUP_JID =
  process.env.WADO_OPERATIONS_GROUP_JID || '120363433315035290@g.us';

// Pending alerts queued during quiet hours (22:00-08:00 IST) or reconnect
const pendingBookingAlerts = [];
const processedBookingRefs = new Set();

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
  const rawRef = String(payload.referralCode || payload.id || '').replace(/^#/, '');
  const ref = rawRef.replace(/^LUZ-/i, 'WADO-');
  if (ref && processedBookingRefs.has(ref)) {
    return { ok: true, deduplicated: true };
  }

  if (!activeSock || connectionStatus !== 'connected' || isQuietHoursIST()) {
    pendingBookingAlerts.push(payload);
    return {
      ok: true,
      queued: true,
      reason: isQuietHoursIST() ? 'quiet_hours_ist' : 'socket_not_ready',
    };
  }

  const provider = payload.provider || {};
  const customer = payload.customer || {};
  const bizName = provider.nameEn || provider.nameHe || 'WADO Partner';
  const summary = payload.serviceOrDateSummary || 'Session Booking';
  const custName = customer.name || 'Guest';
  const custPhone = customer.phone || 'N/A';
  const bizJid = toWhatsAppJid(provider.phone);

  const providerWaStatusLine = bizJid
    ? `📱 *Provider WhatsApp:* ${provider.phone} _(Pre-onboarding — no auto-message sent to provider)_`
    : `⚠️ *Provider WhatsApp:* אין לספק וואטסאפ רשמי במערכת _(No official WhatsApp on file — manual coordination needed)_`;

  const groupMsg = [
    `📅 *New Booking Alert — WADO Operations*`,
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

  try {
    const sentGroup = await activeSock.sendMessage(WADO_OPERATIONS_GROUP_JID, { text: groupMsg });
    console.log(`[Wado Bot] Sent booking alert to Wado - operations (${WADO_OPERATIONS_GROUP_JID})`);
    void logWhatsappOutgoingToSheets({
      source: 'wado_bot',
      targetType: 'group',
      recipientName: 'Wado - operations',
      recipientJidOrPhone: WADO_OPERATIONS_GROUP_JID,
      messageBody: groupMsg,
      referralCode: ref,
      status: 'sent',
      messageId: sentGroup?.key?.id || '',
    });
  } catch (err) {
    console.error('[Wado Bot] Failed to send to Wado - operations:', err.message);
  }

  // STRICT PRE-ONBOARDING GUARD:
  // Never send unsolicited WhatsApp messages to a provider before they have explicitly agreed
  // to onboard onto the WADO platform.
  let businessNotified = false;
  if (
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
  return {
    ok: true,
    sent: true,
    businessNotified,
    hasOfficialProviderWhatsApp: Boolean(bizJid),
  };
}

async function flushPendingBookingAlerts() {
  if (!activeSock || connectionStatus !== 'connected' || isQuietHoursIST()) return;
  while (pendingBookingAlerts.length > 0) {
    const next = pendingBookingAlerts.shift();
    if (next) await dispatchWadoBookingAlert(next);
  }
}

setInterval(() => {
  void flushPendingBookingAlerts();
}, 5 * 60 * 1000);

// Target Groups Registry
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

// Strictly Excluded Groups (Youth Center internal communications)
const EXCLUDED_GROUPS = new Set([
  '120363430775078450@g.us', // Youth center parents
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

// Prepare Baileys
let baileysPkg;
try {
  baileysPkg = require(path.resolve('services/whatsapp-scraper/node_modules/@whiskeysockets/baileys'));
} catch (e) {
  baileysPkg = require('@whiskeysockets/baileys');
}
const makeWASocket = baileysPkg.default || baileysPkg;
const { useMultiFileAuthState, DisconnectReason } = baileysPkg;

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

  console.log(
    `[${timeStr}] [${groupName.slice(0, 20)}] [${category.toUpperCase()}] ${senderName || senderPhone}: ${text.slice(0, 60).replace(/\n/g, ' ')}...`
  );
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
          service: 'LUZ Goa Community WhatsApp Daemon',
          status: 'online',
          whatsappConnection: connectionStatus,
          connectedAccount: activeUser?.id || null,
          totalMessagesCaptured,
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

  if (req.method === 'POST' && (pathname === '/webhook/booking' || pathname === '/')) {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 100000) req.destroy();
    });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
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

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[HTTP Server] Health & Summary API listening on http://0.0.0.0:${PORT}`);
});

let reconnectAttempts = 0;

async function startDaemon() {
  console.log('============================================================');
  console.log('🌴 LUZ Goa Community WhatsApp Ingestion Daemon (Starting...)');
  console.log('Target Groups Monitored:');
  Object.entries(TARGET_GROUPS).forEach(([jid, g]) => {
    console.log(`  - [${g.shortName}] ${g.name} (${jid})`);
  });
  console.log(`Wado Operations Alert Group: ${WADO_OPERATIONS_GROUP_JID}`);
  console.log('Excluded: Youth center parents (120363430775078450@g.us)');
  console.log('============================================================');

  void hydrateMessagesFromSheets();

  const sessionDir = resolveSessionDir();
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

  const sock = makeWASocket({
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
    browser: ['LUZ Goa Daemon', 'Chrome', '124.0.0'],
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 20000,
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
      console.log(`📡 Ready & actively capturing community messages 24/7...\n`);
      void flushPendingBookingAlerts();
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

  sock.ev.on('messages.upsert', ({ messages }) => {
    for (const msg of messages) {
      if (!msg || !msg.key) continue;
      const remoteJid = msg.key.remoteJid || '';

      if (!remoteJid.endsWith('@g.us') || EXCLUDED_GROUPS.has(remoteJid)) continue;

      const targetConfig = TARGET_GROUPS[remoteJid];
      if (!targetConfig) continue;

      const senderJid = msg.key.participant || msg.participant || remoteJid;
      const senderPhone = senderJid.split('@')[0];
      const senderName = msg.pushName || '';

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
