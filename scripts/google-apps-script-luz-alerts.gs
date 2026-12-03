/**
 * ============================================================================
 * LUZ GOA — Google Apps Script Backend (Leads CRM + Gmail + Telegram + Bot)
 * ============================================================================
 * חשוב: יש להריץ ולפרוס את הסקריפט מתוך חשבון הגוגל הרשמי של המערכת:
 * Account / Sender: luzschedu@gmail.com
 *
 * הוראות התקנה מהירות (2 דקות):
 * 1. התחברו לחשבון luzschedu@gmail.com ופתחו Google Sheet חדש (או https://script.new)
 * 2. בתפריט העליון לחצו על: Extensions -> Apps Script
 * 3. מחקו את הקוד הקיים והדביקו את כל הקובץ הזה. שמרו (Ctrl+S).
 * 4. בסרגל הכלים בחרו בפונקציה `setupAndTestLuzAlerts` ולחצו על **Run**
 *    אשרו הרשאות חד-פעמיות (Review Permissions -> Advanced -> Go to project -> Allow).
 *    הבדיקה תיצור את הלשונית בגיליון ותשלח מייל בדיקה מ-luzschedu@gmail.com!
 * 5. לחצו למעלה על **Deploy -> New deployment**:
 *    - סוג: **Web app**
 *    - Execute as: **Me (luzschedu@gmail.com)**
 *    - Who has access: **Anyone**  <-- קריטי כדי שהאתר יוכל לשלוח מכל מכשיר!
 *    - לחצו **Deploy** והעתיקו את כתובת ה-Web App URL (מסתיימת ב-`/exec`).
 * 6. הדביקו את הכתובת בלשונית Admin & Leads באתר או שלחו אותה בצ'אט לצריבה קבועה!
 * ============================================================================
 */

const CONFIG = {
  // החשבון שממנו רץ הסקריפט וממנו נשלחים המיילים:
  SENDER_EMAIL: 'luzschedu@gmail.com',
  SENDER_NAME: 'LUZ Goa Platform',

  // כתובת המייל לקבלת התראות הלידים (ניתן להוסיף כתובות נוספות מופרדות בפסיק):
  ADMIN_EMAIL: 'luzschedu@gmail.com',
  SEND_EMAIL_ALERTS: true,

  // אופציונלי: התראה מיידית גם לטלגרם (הטוקן נשאר פרטי ומוגן בתוך חשבון גוגל!)
  TELEGRAM_BOT_TOKEN: '', // למשל: '123456789:ABCdefGHIjklMNO...'
  TELEGRAM_CHAT_ID: '',   // למשל: '987654321' או '-100123456789'

  // אופציונלי: העברה אוטומטית גם לבוט הוואטסאפ "בן" / Wado Bot ב-Render
  BEN_WHATSAPP_WEBHOOK_URL: 'https://wado-tcpf.onrender.com/webhook/booking',

  SHEET_TAB_NAME: 'LUZ_Referrals',
  WHATSAPP_LOG_TAB_NAME: 'Whatsapp Messages',
  COMMUNITY_MESSAGES_TAB_NAME: 'Community_Messages',
  LEADS_SPREADSHEET_ID: '1Wy_m63Rrsux7XIpn_gpVPQufGWvbYKOu0YAPZzuLW6k',
};

/**
 * הרץ פונקציה זו פעם אחת מתוך עורך ה-Apps Script ( תחת luzschedu@gmail.com ) כדי לאשר הרשאות ולבדוק!
 */
function setupAndTestLuzAlerts() {
  const { spreadsheet, sheet } = getOrCreateLeadsSheet_();
  const samplePayload = {
    event: 'luz.provider_referral',
    referralCode: 'WADO-TEST-GAS',
    environment: 'prod',
    createdAt: new Date().toISOString(),
    timestampLocal: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata' }),
    actionType: 'whatsapp_click',
    actionLabelHe: 'בדיקת חיבור Google Apps Script',
    provider: {
      id: 'prod-biz-soli-rebirthing',
      nameHe: 'סולי — ריברסינג וטיפול רגשי (CBT)',
      nameEn: 'Soli — Rebirthing & CBT',
      ownerOrHost: 'Soli / סולי',
      phone: '+66 64 094 9859',
      categoryOrType: 'Bodywork & Healing',
      area: 'Patnem',
      contactLang: 'he',
    },
    customer: {
      name: 'WADO System Test',
      phone: '+972-52-000-0000',
    },
    serviceOrDateSummary: 'Verification test from luzschedu@gmail.com (Google Sheets + Gmail)',
  };

  processReferralEvent_(samplePayload, spreadsheet, sheet);
  Logger.log('Test succeeded! Leads Google Sheet URL: ' + spreadsheet.getUrl());
}

function doGet(e) {
  try {
    const action = e && e.parameter && e.parameter.action ? e.parameter.action : '';
    if (action === 'community_messages') {
      const limit = parseInt((e.parameter && e.parameter.limit) || '250', 10) || 250;
      const items = getCommunityMessages_(limit);
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, count: items.length, items: items })
      ).setMimeType(ContentService.MimeType.JSON);
    }
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      service: 'WADO Goa Google Apps Script Webhook',
      senderAccount: CONFIG.SENDER_EMAIL,
      status: 'active',
      timestamp: new Date().toISOString(),
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(rawBody);

    const dedupKey = 'wado_' + (data.referralCode || '') + '_' + (data.actionType || '');
    const cache = CacheService.getScriptCache();
    if (
      data.referralCode &&
      data.referralCode !== 'WADO-TEST-001' &&
      data.referralCode !== 'LUZ-TEST-001' &&
      cache.get(dedupKey)
    ) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, deduplicated: true })
      ).setMimeType(ContentService.MimeType.JSON);
    }
    cache.put(dedupKey, '1', 15);

    if (data.event === 'luz.community_message') {
      const msgResult = processCommunityMessage_(data.message || data);
      return ContentService.createTextOutput(
        JSON.stringify({
          ok: true,
          event: 'luz.community_message',
          tab: CONFIG.COMMUNITY_MESSAGES_TAB_NAME,
          sheetUrl: msgResult.sheetUrl,
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (data.event === 'luz.whatsapp_outgoing') {
      const waResult = processWhatsappOutgoingLog_(data);
      return ContentService.createTextOutput(
        JSON.stringify({
          ok: true,
          event: 'luz.whatsapp_outgoing',
          tab: CONFIG.WHATSAPP_LOG_TAB_NAME,
          sheetUrl: waResult.sheetUrl,
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (data.event === 'luz.youth_center_event_rsvp' && data.youthCenterEvent) {
      const ycResult = processYouthCenterEventRegistration_(data);
      return ContentService.createTextOutput(
        JSON.stringify({
          ok: true,
          event: 'luz.youth_center_event_rsvp',
          youthCenterSheetUrl: ycResult.sheetUrl,
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const { spreadsheet, sheet } = getOrCreateLeadsSheet_();
    processReferralEvent_(data, spreadsheet, sheet);

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        referralCode: data.referralCode,
        sheetUrl: spreadsheet.getUrl(),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: false,
        error: String(err && err.message ? err.message : err),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function processYouthCenterEventRegistration_(data) {
  const goaTime = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd/MM/yyyy HH:mm:ss');
  const yc = data.youthCenterEvent || {};
  const props = PropertiesService.getScriptProperties();
  let ycSs = null;
  const savedYcId = props.getProperty('LUZ_YOUTH_CENTER_SPREADSHEET_ID') || '1I3EEIlSbA83KK_t-ElZVb5ILACKs598FhjkR7pOASH4';
  if (savedYcId) {
    try {
      ycSs = SpreadsheetApp.openById(savedYcId);
    } catch (e) {
      ycSs = null;
    }
  }
  if (!ycSs) {
    ycSs = SpreadsheetApp.create('LUZ Goa — Youth Center Events Roster');
    props.setProperty('LUZ_YOUTH_CENTER_SPREADSHEET_ID', ycSs.getId());
  }

  const isSubscriberBool =
    yc.isSubscriberBool === true ||
    yc.isSubscriber === true ||
    yc.isSubscriber === 'true' ||
    String(yc.isSubscriber).toLowerCase().indexOf('yes') === 0 ||
    String(yc.isSubscriber).indexOf('מנוי') !== -1;

  const isTournament =
    data.actionType === 'table_tennis_tournament_registration' ||
    yc.eventId === 'yc-2026-12-12-table-tennis-tournament' ||
    Boolean(yc.ageGroup);

  const headers = [
    'Goa Timestamp',
    'Event Title',
    'Schedule',
    'Participant Name',
    'Monthly Subscriber',
    'Parent Name',
    'Parent Phone',
    'Notes',
  ];

  let masterSheet = ycSs.getSheetByName('Youth_Center_Events') || ycSs.getSheetByName('All_Registrations');
  if (!masterSheet) {
    masterSheet = ycSs.insertSheet('Youth_Center_Events');
    masterSheet.appendRow(headers);
    masterSheet.setFrozenRows(1);
  }

  const row = [
    goaTime,
    yc.titleEn || yc.titleHe || '',
    yc.schedule || '',
    yc.participantName || '',
    isSubscriberBool ? 'Yes (Youth Club Member / Subscriber)' : 'No (₹200 / Single Entry)',
    yc.parentName || '',
    yc.parentPhone || '',
    yc.notes || '',
  ];
  masterSheet.appendRow(row);

  if (isTournament) {
    const ttTabName = 'Table_Tennis_Tournament';
    let ttSheet = ycSs.getSheetByName(ttTabName);
    if (!ttSheet) {
      ttSheet = ycSs.insertSheet(ttTabName);
      const ttHeaders = [
        'Timestamp (Goa IST)',
        'Registration ID',
        'Full Name',
        'Date of Birth',
        'Age Group',
        'Playing Level',
        'Borrow Racket?',
        'Player Phone / WhatsApp',
        'Email',
        'Parent Full Name (Under 18)',
        'Parent Phone (Under 18)',
        'Youth Club Member?',
        'Entry Fee (INR)',
        'Payment Status',
        'Schedule',
        'Environment',
      ];
      ttSheet.appendRow(ttHeaders);
      ttSheet.setFrozenRows(1);
      const headerRange = ttSheet.getRange(1, 1, 1, ttHeaders.length);
      headerRange.setBackground('#163024');
      headerRange.setFontColor('#FAF6EE');
      headerRange.setFontWeight('bold');
    }

    const feeInr = typeof yc.entryFeeInr === 'number' ? yc.entryFeeInr : (isSubscriberBool ? 0 : 200);
    ttSheet.appendRow([
      goaTime,
      '#' + (data.referralCode || 'TT'),
      yc.participantName || '',
      yc.dateOfBirth || '',
      yc.ageGroup || '',
      yc.playingLevel || '',
      yc.borrowRacket || 'No',
      yc.playerPhone || '',
      yc.playerEmail || 'N/A',
      yc.guardianName || yc.parentName || 'N/A',
      yc.guardianPhone || 'N/A',
      isSubscriberBool ? 'Yes – Free Entry' : 'No – ₹200 Entry Fee',
      feeInr,
      yc.paymentStatus || (isSubscriberBool ? 'Free (Youth Club Member)' : 'Pending ₹200 verification'),
      yc.schedule || 'Saturday 12 & Sunday 13 December · 10:00–13:00',
      String(data.environment || 'prod').toUpperCase(),
    ]);
  } else {
    // Also log to a per-event tab inside the dedicated Youth Center Spreadsheet
    const safeTabName = String(yc.titleHe || yc.eventId || 'Event')
      .replace(/[:\\/?*\[\]]/g, ' ')
      .trim()
      .slice(0, 28);
    if (safeTabName) {
      let eventTab = ycSs.getSheetByName(safeTabName);
      if (!eventTab) {
        eventTab = ycSs.insertSheet(safeTabName);
        eventTab.appendRow(headers);
        eventTab.setFrozenRows(1);
      }
      eventTab.appendRow(row);
    }
  }

  return { sheetUrl: ycSs.getUrl() };
}

function processReferralEvent_(data, spreadsheet, sheet) {
  const goaTime = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd/MM/yyyy HH:mm:ss');
  const provider = data.provider || {};
  const customer = data.customer || {};
  const cleanRef = String(data.referralCode || 'WADO')
    .replace(/^#/, '')
    .replace(/^LUZ-/i, 'WADO-');
  const rawProviderPhone = String(provider.displayPhone || provider.phone || '');
  const providerDigits = rawProviderPhone.replace(/[^0-9]/g, '');
  const hasOfficialWa = providerDigits.length >= 8;

  // 1. Append lead row to Google Sheets
  sheet.appendRow([
    goaTime,
    '#' + cleanRef,
    String(data.environment || 'prod').toUpperCase(),
    data.actionLabelHe || data.actionType || 'Provider Referral',
    provider.nameEn || provider.nameHe || '',
    provider.nameHe || '',
    provider.ownerOrHost || '',
    hasOfficialWa ? rawProviderPhone : 'אין וואטסאפ רשמי (No official WA)',
    provider.categoryOrType || '',
    provider.area || '',
    provider.contactLang === 'en' ? 'English' : 'Hebrew',
    customer.name || 'Website Visitor',
    customer.phone || 'Direct Click',
    data.serviceOrDateSummary || '—',
  ]);

  // 2. Send formatted Gmail alert from luzschedu@gmail.com
  if (CONFIG.SEND_EMAIL_ALERTS && CONFIG.ADMIN_EMAIL) {
    const subject =
      'WADO Goa Lead: ' +
      (provider.nameEn || provider.nameHe || 'Provider') +
      ' [#' +
      cleanRef +
      ']';

    const customerDigits = String(customer.phone || '').replace(/[^0-9]/g, '');

    const htmlBody = [
      '<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;background:#FAF6EE;padding:20px;border-radius:14px;border:1px solid #E5DCCB;color:#163024;">',
      '<h2 style="margin:0 0 12px 0;color:#163024;">פנייה חדשה לספק מתוך פלטפורמת WADO גואה</h2>',
      '<div style="background:#FFFFFF;padding:16px;border-radius:10px;border:1px solid #E5DCCB;line-height:1.7;">',
      '<div><strong>מזהה הפניה:</strong> <span style="font-family:monospace;background:#163024;color:#EAB354;padding:2px 7px;border-radius:5px;">#' +
        cleanRef +
        '</span></div>',
      '<div><strong>סוג פעולה:</strong> ' + (data.actionLabelHe || data.actionType || '') + '</div>',
      '<div><strong>ספק / שירות:</strong> ' +
        (provider.nameHe || provider.nameEn || '') +
        ' (' +
        (provider.ownerOrHost || '') +
        ')</div>',
      '<div><strong>קטגוריה ואזור:</strong> ' +
        (provider.categoryOrType || '') +
        ' | ' +
        (provider.area || '') +
        '</div>',
      '<div><strong>טלפון ספק:</strong> <span dir="ltr">' +
        (hasOfficialWa ? provider.phone : 'אין וואטסאפ רשמי (No official WA)') +
        '</span></div>',
      '<div><strong>שפת הודעת השיוך לספק:</strong> ' +
        (provider.contactLang === 'en' ? 'English' : 'עברית') +
        '</div>',
      '<hr style="border:none;border-top:1px solid #EEE5D5;margin:10px 0;" />',
      '<div><strong>פרטי הפונה:</strong> ' +
        (customer.name || 'מבקר/ת באתר') +
        (customer.phone ? ' (<span dir="ltr">' + customer.phone + '</span>)' : ' (לחיצה ישירה)') +
        '</div>',
      '<div><strong>פירוט תור / מועד:</strong> ' + (data.serviceOrDateSummary || '—') + '</div>',
      '<div><strong>זמן (שעון גואה) וסביבה:</strong> ' +
        goaTime +
        ' | ' +
        String(data.environment || 'prod').toUpperCase() +
        '</div>',
      '</div>',
      '<div style="margin-top:16px;">',
      '<a href="' +
        spreadsheet.getUrl() +
        '" style="display:inline-block;background:#163024;color:#FAF6EE;text-decoration:none;padding:9px 14px;border-radius:8px;font-weight:bold;margin-left:8px;">פתיחת גיליון הלידים (Google Sheets)</a>',
      providerDigits
        ? '<a href="https://wa.me/' +
          providerDigits +
          '" style="display:inline-block;background:#C85A32;color:#FFFFFF;text-decoration:none;padding:9px 14px;border-radius:8px;font-weight:bold;margin-left:8px;">וואטסאפ לספק</a>'
        : '',
      customerDigits
        ? '<a href="https://wa.me/' +
          customerDigits +
          '" style="display:inline-block;background:#2A6F7B;color:#FFFFFF;text-decoration:none;padding:9px 14px;border-radius:8px;font-weight:bold;">וואטסאפ לפונה</a>'
        : '',
      '</div>',
      '</div>',
    ].join('');

    MailApp.sendEmail({
      to: CONFIG.ADMIN_EMAIL,
      replyTo: CONFIG.SENDER_EMAIL,
      name: CONFIG.SENDER_NAME,
      subject: subject,
      htmlBody: htmlBody,
    });
  }

  // 3. Optional Telegram Bot Push
  if (CONFIG.TELEGRAM_BOT_TOKEN && CONFIG.TELEGRAM_CHAT_ID) {
    const tgText = [
      'פנייה חדשה לספק מתוך LUZ גואה!',
      '• מזהה: #' + (data.referralCode || ''),
      '• פעולה: ' + (data.actionLabelHe || data.actionType || ''),
      '• ספק: ' + (provider.nameHe || provider.nameEn || '') + ' (' + (provider.ownerOrHost || '') + ')',
      '• אזור וטלפון: ' + (provider.area || '') + ' | ' + (provider.phone || ''),
      '• פונה: ' + (customer.name || 'מבקר/ת באתר') + (customer.phone ? ' (' + customer.phone + ')' : ''),
      data.serviceOrDateSummary ? '• פירוט: ' + data.serviceOrDateSummary : '',
      '• זמן גואה: ' + goaTime,
    ]
      .filter(Boolean)
      .join('\n');

    UrlFetchApp.fetch(
      'https://api.telegram.org/bot' + CONFIG.TELEGRAM_BOT_TOKEN + '/sendMessage',
      {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          chat_id: CONFIG.TELEGRAM_CHAT_ID,
          text: tgText,
        }),
        muteHttpExceptions: true,
      }
    );
  }

  // 4. Optional forward to "Ben" WhatsApp Bot
  if (
    data.actionType === 'whatsapp_click' ||
    data.actionType === 'whatsapp_group_click'
  ) {
    processWhatsappOutgoingLog_({
      source: 'web',
      targetType: data.actionType === 'whatsapp_group_click' ? 'group' : 'business',
      recipientName: provider.nameEn || provider.nameHe || '',
      recipientJidOrPhone: provider.phone || '',
      messageBody: data.serviceOrDateSummary || data.actionLabelEn || data.actionType,
      referralCode: data.referralCode || '',
      status: 'user_wa_click',
      messageId: '',
    });
  }

  if (CONFIG.BEN_WHATSAPP_WEBHOOK_URL) {
    try {
      UrlFetchApp.fetch(CONFIG.BEN_WHATSAPP_WEBHOOK_URL, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(data),
        muteHttpExceptions: true,
      });
    } catch (err) {
      Logger.log('[Wado Bot Forward Warning] Could not reach Render bot: ' + err);
    }
  }
}

function getTargetSpreadsheet_() {
  let ss = null;
  if (CONFIG.LEADS_SPREADSHEET_ID) {
    try {
      ss = SpreadsheetApp.openById(CONFIG.LEADS_SPREADSHEET_ID);
    } catch (e) {
      ss = null;
    }
  }
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    const props = PropertiesService.getScriptProperties();
    const savedId = props.getProperty('LUZ_GOA_SPREADSHEET_ID');
    if (savedId) {
      try {
        ss = SpreadsheetApp.openById(savedId);
      } catch (e) {
        ss = null;
      }
    }
    if (!ss) {
      ss = SpreadsheetApp.create('LUZ Goa — Provider Referrals & Leads CRM');
      props.setProperty('LUZ_GOA_SPREADSHEET_ID', ss.getId());
    }
  }
  return ss;
}

function processWhatsappOutgoingLog_(data) {
  const ss = getTargetSpreadsheet_();
  let waSheet = ss.getSheetByName(CONFIG.WHATSAPP_LOG_TAB_NAME);
  if (!waSheet) {
    waSheet = ss.insertSheet(CONFIG.WHATSAPP_LOG_TAB_NAME);
  }
  if (waSheet.getLastRow() === 0) {
    const headers = [
      'Timestamp (IST)',
      'Source',
      'Target Type',
      'Recipient Name',
      'Recipient Phone / JID',
      'Message Body',
      'Referral Code',
      'Status',
      'Message ID',
    ];
    waSheet.appendRow(headers);
    waSheet.setFrozenRows(1);
    const headerRange = waSheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#163024');
    headerRange.setFontColor('#FAF6EE');
    headerRange.setFontWeight('bold');
  }

  const goaTime = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd/MM/yyyy HH:mm:ss');
  waSheet.appendRow([
    goaTime,
    data.source || 'bot',
    data.targetType || 'business',
    data.recipientName || '',
    data.recipientJidOrPhone || '',
    data.messageBody || '',
    data.referralCode || '',
    data.status || 'sent',
    data.messageId || '',
  ]);

  return { sheetUrl: ss.getUrl() };
}

function getOrCreateLeadsSheet_() {
  const ss = getTargetSpreadsheet_();

  let sheet = ss.getSheetByName(CONFIG.SHEET_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_TAB_NAME);
    const headers = [
      'Goa Timestamp',
      'LUZ Referral Code',
      'Environment',
      'Action',
      'Provider (EN)',
      'Provider (HE)',
      'Owner / Host',
      'Provider Phone',
      'Category',
      'Area',
      'Provider Msg Lang',
      'Customer Name',
      'Customer Phone',
      'Service / Schedule Details',
    ];
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#163024');
    headerRange.setFontColor('#FAF6EE');
    headerRange.setFontWeight('bold');
  }

  return { spreadsheet: ss, sheet: sheet };
}

function getOrCreateCommunityMessagesSheet_() {
  const ss = getTargetSpreadsheet_();
  let sheet = ss.getSheetByName(CONFIG.COMMUNITY_MESSAGES_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.COMMUNITY_MESSAGES_TAB_NAME);
  }
  if (sheet.getLastRow() === 0) {
    const headers = [
      'id',
      'dateStr',
      'timeStr',
      'timestamp',
      'groupJid',
      'groupName',
      'senderJid',
      'senderPhone',
      'senderName',
      'category',
      'area',
      'contactPhone',
      'priceInfo',
      'mediaType',
      'text',
      'createdAt',
    ];
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#163024');
    headerRange.setFontColor('#FAF6EE');
    headerRange.setFontWeight('bold');
  }
  return { spreadsheet: ss, sheet: sheet };
}

function processCommunityMessage_(m) {
  const { spreadsheet, sheet } = getOrCreateCommunityMessagesSheet_();
  sheet.appendRow([
    m.id || '',
    m.dateStr || '',
    m.timeStr || '',
    m.timestamp || Date.now(),
    m.groupJid || '',
    m.groupName || '',
    m.senderJid || '',
    m.senderPhone || '',
    m.senderName || '',
    m.category || '',
    m.area || '',
    m.contactPhone || '',
    m.priceInfo || '',
    m.mediaType || '',
    m.text || '',
    m.createdAt || new Date().toISOString(),
  ]);
  return { sheetUrl: spreadsheet.getUrl() };
}

function getCommunityMessages_(limit) {
  const { sheet } = getOrCreateCommunityMessagesSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const startRow = Math.max(2, lastRow - limit + 1);
  const numRows = lastRow - startRow + 1;
  const rows = sheet.getRange(startRow, 1, numRows, 16).getValues();
  return rows.map(function (r) {
    return {
      id: String(r[0] || ''),
      dateStr: String(r[1] || ''),
      timeStr: String(r[2] || ''),
      timestamp: Number(r[3]) || 0,
      groupJid: String(r[4] || ''),
      groupName: String(r[5] || ''),
      senderJid: String(r[6] || ''),
      senderPhone: String(r[7] || ''),
      senderName: String(r[8] || ''),
      category: String(r[9] || ''),
      area: String(r[10] || ''),
      contactPhone: String(r[11] || ''),
      priceInfo: String(r[12] || ''),
      mediaType: String(r[13] || ''),
      text: String(r[14] || ''),
      createdAt: String(r[15] || ''),
    };
  });
}
