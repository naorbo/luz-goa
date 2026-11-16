#!/usr/bin/env node
/**
 * Send official domain launch announcement to "Wado - operations" group (120363433315035290@g.us)
 */

const fs = require('node:fs');
const path = require('node:path');

const WADO_OPERATIONS_GROUP_JID = '120363433315035290@g.us';
const LOCAL_LUZ_SESSION = path.resolve(process.cwd(), '.wa-luz-session');
const GAS_WEBHOOK_URL =
  process.env.LUZ_GAS_WEBHOOK_URL ||
  'https://script.google.com/macros/s/AKfycbwGwt1q-aWG9CWNrCqDNBx2NG3w_cKQhNFTTxJ2XmIlHGNIh_aK2xM6jDIjq9Yj2LGp/exec';

// Baileys Loader
let baileysPkg;
try {
  baileysPkg = require('@whiskeysockets/baileys');
} catch {
  try {
    baileysPkg = require(path.resolve('services/whatsapp-scraper/node_modules/@whiskeysockets/baileys'));
  } catch {
    baileysPkg = require('C:\\podkids\\node_modules\\@whiskeysockets\\baileys');
  }
}

const makeWASocket = baileysPkg.default || baileysPkg;
const { useMultiFileAuthState, DisconnectReason, Browsers } = baileysPkg;

function getCurrentHourIST() {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  return parseInt(hourStr, 10);
}

function getFormattedIST() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date());
}

async function logWhatsappOutgoingToSheets(entry) {
  if (!GAS_WEBHOOK_URL) return;
  try {
    await fetch(GAS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        event: 'luz.whatsapp_outgoing',
        source: entry.source || 'wado_admin',
        targetType: entry.targetType || 'group',
        recipientName: entry.recipientName || 'Wado - operations',
        recipientJidOrPhone: entry.recipientJidOrPhone || WADO_OPERATIONS_GROUP_JID,
        messageBody: entry.messageBody || '',
        referralCode: entry.referralCode || 'DOMAIN-LAUNCH',
        status: entry.status || 'sent',
        messageId: entry.messageId || '',
      }),
    });
    console.log('✅ Logged message to Google Sheets');
  } catch (err) {
    console.warn('⚠️ Failed to log to Sheets:', err.message);
  }
}

const announcementMessage = [
  `🌐 *Big Milestone Announcement: Official Launch of WADO.WORLD!* 🚀🌴`,
  ``,
  `Dear Team,`,
  ``,
  `We are thrilled to announce that our official global brand domain is now *LIVE* and fully secured with SSL!`,
  ``,
  `👉 *Main Platform:* https://www.wado.world`,
  `_(Clean auto-redirect also active from https://wado.world)_`,
  ``,
  `🌟 *What This Means for Our Journey:*`,
  `• *Global Brand Identity:* Transitioning to *WADO* ("What To Do") decouples our platform from a single geographic hub, setting the foundation for seamless expansion into future community destinations while South Goa remains our vibrant flagship.`,
  `• *Unified Experience:* All weekly events, verified local business profiles, the Colomb Youth Center portal, and self-service booking calendars are now actively served under our official custom domain.`,
  `• *Optimized SEO & Discoverability:* Complete Schema.org structured data, bilingual alternates, and high-performance CDN caching are now live worldwide.`,
  ``,
  `Here's to this exciting new chapter! Wishing all of us huge success, positive impact, and fruitful growth on this journey together. 🥂✨`,
  ``,
  `Let's build something extraordinary! 💪🌱`,
].join('\n');

async function main() {
  console.log(`[Time Check] Current time in India: ${getFormattedIST()} (IST)`);
  const hour = getCurrentHourIST();

  if (hour >= 22 || hour < 8) {
    console.error('🛑 [QUIET HOURS LOCK] Current time is in quiet hours (22:00-08:00 IST). Aborting.');
    process.exit(1);
  }

  if (!fs.existsSync(LOCAL_LUZ_SESSION)) {
    console.error(`❌ Session directory not found: ${LOCAL_LUZ_SESSION}`);
    process.exit(1);
  }

  console.log(`[Session] Loading session from: ${LOCAL_LUZ_SESSION}`);
  const { state, saveCreds } = await useMultiFileAuthState(LOCAL_LUZ_SESSION);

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
    browser: Browsers.ubuntu('Chrome'),
    connectTimeoutMs: 30000,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      console.log(`✅ WhatsApp Connected as: ${sock.user?.id}`);
      try {
        console.log(`📤 Sending domain launch announcement to Wado - operations (${WADO_OPERATIONS_GROUP_JID})...`);
        const sentMsg = await sock.sendMessage(WADO_OPERATIONS_GROUP_JID, { text: announcementMessage });
        const messageId = sentMsg?.key?.id || '';
        console.log(`🎉 Announcement sent successfully! Message ID: ${messageId}`);

        await logWhatsappOutgoingToSheets({
          source: 'wado_admin',
          targetType: 'group',
          recipientName: 'Wado - operations',
          recipientJidOrPhone: WADO_OPERATIONS_GROUP_JID,
          messageBody: announcementMessage,
          referralCode: 'DOMAIN-LAUNCH',
          status: 'sent',
          messageId,
        });

        setTimeout(() => {
          try {
            sock.end();
          } catch {}
          console.log('✅ Done and socket closed cleanly.');
          process.exit(0);
        }, 2000);
      } catch (err) {
        console.error('❌ Failed to send announcement:', err.message);
        try {
          sock.end();
        } catch {}
        process.exit(1);
      }
    } else if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      if (statusCode === DisconnectReason.loggedOut) {
        console.error('❌ WhatsApp session logged out.');
        process.exit(1);
      }
    }
  });
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
