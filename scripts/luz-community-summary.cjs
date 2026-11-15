/**
 * ============================================================================
 * LUZ Goa — Community Daily Summary Generator
 * Reads from SQLite / JSONL message archives and generates structured markdown
 * digests by category, area, and group.
 *
 * Usage:
 *   node scripts/luz-community-summary.cjs
 *   node scripts/luz-community-summary.cjs --date 2026-11-13
 *   node scripts/luz-community-summary.cjs --group hebrew
 *   node scripts/luz-community-summary.cjs --hours 24
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve('data');
const DB_PATH = path.join(DATA_DIR, 'community_messages.sqlite');
const MESSAGES_DIR = path.join(DATA_DIR, 'community-messages');

// Parse CLI args
const args = process.argv.slice(2);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const targetDate =
  getArg('--date') ||
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
const groupFilter = getArg('--group', 'all').toLowerCase(); // 'all' | 'hebrew' | 'sgc1' | 'rentals'

// Load messages from SQLite or JSONL
function loadMessages() {
  let messages = [];

  // 1. Try SQLite
  try {
    const { DatabaseSync } = require('node:sqlite');
    if (fs.existsSync(DB_PATH)) {
      const db = new DatabaseSync(DB_PATH);
      let query = `SELECT * FROM messages WHERE date_str = ? ORDER BY timestamp ASC`;
      const stmt = db.prepare(query);
      messages = stmt.all(targetDate);
      db.close();
      if (messages.length > 0) return messages;
    }
  } catch (e) {
    // Fallback to JSONL
  }

  // 2. Try JSONL
  const jsonlFile = path.join(MESSAGES_DIR, `${targetDate}.jsonl`);
  if (fs.existsSync(jsonlFile)) {
    const lines = fs.readFileSync(jsonlFile, 'utf8').split('\n').filter((l) => l.trim().length > 0);
    messages = lines.map((l) => JSON.parse(l));
  }

  return messages;
}

const allMessages = loadMessages();

// Apply group filter
const filtered = allMessages.filter((m) => {
  if (groupFilter === 'all') return true;
  if (groupFilter === 'hebrew' || groupFilter === 'israel') {
    return (m.group_name || m.groupName || '').includes('הקהילה');
  }
  if (groupFilter === 'rentals' || groupFilter === 'housing') {
    return (m.group_name || m.groupName || '').includes('House Hunt');
  }
  if (groupFilter === 'kids' || groupFilter === 'parents') {
    return (m.group_name || m.groupName || '').includes('Parents');
  }
  return true;
});

// Category groupings
const categories = {
  housing: { label: '🏠 דיור, דירות וסאבלטים', items: [] },
  rides_delivery: { label: '🚗 טרמפים, מוניות ומשלוחים', items: [] },
  events_workshops: { label: '🎉 אירועים, סדנאות ויוגה', items: [] },
  kids_family: { label: '👶 ילדים, נוער ומשפחה', items: [] },
  buy_sell: { label: '🛵 מרקטפלייס, ציוד וקטנועים', items: [] },
  general_chat: { label: '💬 שאלות, המלצות ושיח קהילתי', items: [] },
};

filtered.forEach((m) => {
  const cat = m.category || 'general_chat';
  if (categories[cat]) {
    categories[cat].items.push(m);
  } else {
    categories.general_chat.items.push(m);
  }
});

// Build Report
console.log(`\n# 🌴 סיכום יומי — קהילות דרום גואה (${targetDate})`);
console.log(`**תאריך:** ${targetDate} | **סה"כ הודעות שנקלטו:** ${filtered.length}\n`);

if (filtered.length === 0) {
  console.log(`> ⏳ לא נקלטו עדיין הודעות עבור תאריך זה (${targetDate}).`);
  console.log(`> ודא שה-Daemon רץ ברקע: \`node scripts/luz-community-daemon.cjs\`\n`);
  process.exit(0);
}

// Summary stats
const groupCounts = {};
filtered.forEach((m) => {
  const gName = m.group_name || m.groupName || 'Unknown';
  groupCounts[gName] = (groupCounts[gName] || 0) + 1;
});

console.log('### 📊 התפלגות לפי קבוצות:');
Object.entries(groupCounts).forEach(([g, c]) => {
  console.log(`- **${g}:** ${c} הודעות`);
});
console.log('');

// Print each category
Object.entries(categories).forEach(([key, cat]) => {
  if (cat.items.length === 0) return;

  console.log(`---\n### ${cat.label} (${cat.items.length})`);
  cat.items.forEach((item, idx) => {
    const time = item.time_str || item.timeStr || '';
    const sender = item.sender_name || item.senderName || item.sender_phone || item.senderPhone || 'חבר קהילה';
    const area = item.area ? ` [${item.area}]` : '';
    const price = item.price_info || item.priceInfo ? ` • **${item.price_info || item.priceInfo}**` : '';
    const phone = item.contact_phone || item.contactPhone ? ` (📞 \`${item.contact_phone || item.contactPhone}\`)` : '';
    const textSnippet = (item.text || '').replace(/\n+/g, ' ').slice(0, 180);

    console.log(`${idx + 1}. **${sender}** (${time})${area}${price}${phone}:`);
    console.log(`   > "${textSnippet}${item.text && item.text.length > 180 ? '...' : ''}"\n`);
  });
});

console.log(`---\n*נוצר אוטומטית ע"י מערכת ההפעלה הקהילתית LUZ Goa (https://my-luz-dc028.web.app)*\n`);
