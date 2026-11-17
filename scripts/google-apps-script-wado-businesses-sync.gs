/**
 * ============================================================================
 * WADO.WORLD -> Google Sheets Automatic Business & Landing Page Sync
 * ============================================================================
 * Target Sheet: https://docs.google.com/spreadsheets/d/1qJR40okiwHjtzP4GQkluTHfnoimFoEoxsa6-fGd48vs/edit
 * Source Feed:  https://www.wado.world/businesses-sync.json
 *
 * Setup (One-time, 30 seconds):
 * 1. Open the Google Sheet -> Extensions -> Apps Script
 * 2. Paste this entire file and Save
 * 3. Reload the Google Sheet -> Click menu "🌴 WADO Sync" -> "🔄 Sync Now"
 * 4. Click "🌴 WADO Sync" -> "⏰ Enable Hourly Auto-Sync"
 * ============================================================================
 */

const WADO_SYNC_FEED_URL = 'https://www.wado.world/businesses-sync.json';
const TAB_ISRAELI_LOCAL = 'Israeli & Local Businesses';
const TAB_ALL_LIVE = 'WADO Live Catalog (All)';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🌴 WADO Sync')
    .addItem('🔄 Sync Now from wado.world', 'syncWadoBusinessesNow')
    .addItem('⏰ Enable Hourly Auto-Sync', 'installHourlyWadoSyncTrigger')
    .addToUi();
}

function installHourlyWadoSyncTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach((t) => {
    if (t.getHandlerFunction() === 'syncWadoBusinessesNow') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('syncWadoBusinessesNow').timeBased().everyHours(1).create();
  SpreadsheetApp.getUi().alert('✅ Hourly Auto-Sync enabled! Tabs will update automatically every hour from wado.world.');
}

function syncWadoBusinessesNow() {
  const res = UrlFetchApp.fetch(WADO_SYNC_FEED_URL, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    throw new Error('Failed to fetch WADO feed: HTTP ' + res.getResponseCode());
  }

  const data = JSON.parse(res.getContentText());
  const allBusinesses = data.businesses || [];
  const israeliAndLocal = allBusinesses.filter((b) => b.segment !== 'Tier 1 International');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  writeBusinessTab(ss, TAB_ISRAELI_LOCAL, israeliAndLocal, data.generatedAt);
  writeBusinessTab(ss, TAB_ALL_LIVE, allBusinesses, data.generatedAt);
}

function writeBusinessTab(ss, sheetName, list, generatedAt) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  sheet.clearContents();
  sheet.clearFormats();

  const headers = [
    '#',
    'Group / Segment',
    'Business Name (EN)',
    'Business Name (HE)',
    'Category',
    'Area / Beach',
    'Phone / WhatsApp',
    'Has Dedicated Landing Page?',
    'WADO Direct Link',
    'Linked Events',
    'Services / Slots',
    'Website / Instagram',
    'Status',
    'Last Synced (UTC)',
  ];

  const rows = [headers];
  list.forEach((b, i) => {
    rows.push([
      i + 1,
      b.segment || '',
      b.businessNameEn || '',
      b.businessNameHe || '',
      b.category || '',
      b.area || '',
      b.phone || 'On request',
      b.hasLandingPage || '',
      b.wadoUrl || '',
      b.linkedEvents || 0,
      b.servicesCount || 0,
      b.websiteOrIg || '',
      b.status || 'Live on WADO',
      generatedAt || new Date().toISOString(),
    ]);
  });

  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);

  // Header styling
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange
    .setBackground('#15241C')
    .setFontColor('#FAF8F5')
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sheet.setFrozenRows(1);

  // Conditional badge colors for "Has Dedicated Landing Page?" (Column 8)
  if (rows.length > 1) {
    const statusRange = sheet.getRange(2, 8, rows.length - 1, 1);
    const bgColors = list.map((b) => [b.hasTier1Boolean ? '#dcfce7' : '#fef3c7']);
    const fontColors = list.map((b) => [b.hasTier1Boolean ? '#166534' : '#92400e']);
    statusRange.setBackgrounds(bgColors).setFontColors(fontColors).setFontWeight('bold');
  }

  sheet.autoResizeColumns(1, headers.length);
}
