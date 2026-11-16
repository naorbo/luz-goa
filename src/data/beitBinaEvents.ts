import { LuzEntity } from '../types/luz';

export const BEIT_BINA_PAYMENT_URL = 'https://bit.ly/47elZLv';
export const BEIT_BINA_WEEKLY_POSTER_URL = '/images/events/beit-bina-weekly-nov15-21.jpg';
export const BEIT_BINA_SPREADSHEET_ID = '1BYBN6bJIAFR0wN8_aX1LlsoiQ8jlevExlrCbn-lr5Pg';
export const BEIT_BINA_SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/1BYBN6bJIAFR0wN8_aX1LlsoiQ8jlevExlrCbn-lr5Pg/edit?gid=0#gid=0';
export const DEFAULT_BEIT_BINA_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbxzn3MjuFAX1CETxkzcvWV1S1c762y2WV5KMEczM_uaLsAvV1X2IQhO5anpWcMPCww_4Q/exec';

export const LEGACY_BEIT_BINA_EVENT_IDS = new Set([
  'bina-2026-11-08-chess-jachnun',
  'bina-2026-11-08-movement',
  'bina-2026-11-09-diwali-study',
  'bina-2026-11-10-calisthenics',
  'bina-2026-11-10-bracelets',
  'bina-2026-11-12-breathwork',
  'bina-2026-11-13-kabbalat-shabbat',
]);

export const CORE_BEIT_BINA_EVENTS: LuzEntity[] = [
  // 1. יום שני 16.11 | 09:30 — סדנה נשית: פייס יוגה וויסות מערכת העצבים בהנחיית מעיין גבסו רג'ואן
  {
    id: 'bina-2026-11-16-face-yoga',
    type: 'workshop',
    titleHe: 'סדנה נשית: פייס יוגה וויסות מערכת העצבים בהנחיית מעיין גבסו רג׳ואן',
    titleEn: 'Women’s Workshop: Face Yoga & Nervous System Regulation with Maayan Gabso Rejuan',
    descriptionHe: `בוקר נשי מיוחד בבית בינ"ה בגואה! 🧘‍♀️✨
מוזמנות לסדנה נשית מרגיעה ומעצימה של פייס יוגה (Face Yoga) וכלים מעשיים לוויסות מערכת העצבים בהנחיית מעיין גבסו רג׳ואן.
נלמד לשחרר מתח מאזור הפנים, הלסת והצוואר, להזרים דם וחיוניות לעור, ולהעניק לעצמנו רגע של רוגע ואיזון פנימי.

ההשתתפות בהרשמה מראש באתר!`,
    descriptionEn: `Women's morning workshop at Beit BINA Goa: Face Yoga and practical tools for nervous system regulation facilitated by Maayan Gabso Rejuan.`,
    area: 'Palolem',
    locationDetailsHe: 'מתחם בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Hub, South Goa',
    hostName: 'מעיין גבסו רג׳ואן · בית בינ"ה',
    hostNameEn: 'Maayan Gabso Rejuan · Beit BINA',
    hostRoleHe: 'מנחת פייס יוגה וויסות מערכת העצבים',
    hostRoleEn: 'Face Yoga & Nervous System Facilitator',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'FREE',
    audience: 'adults',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'סדנה נשית', 'פייס יוגה', 'ויסות מערכת העצבים', 'מעיין גבסו רג׳ואן'],
    rsvpCount: 14,
    date: '2026-11-16',
    dayOfWeek: 1, // Monday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '09:30',
    endTime: '11:00',
  },

  // 2. יום שני 16.11 | 20:30 — ריברסינג עם חיים (מוגבל ל-12 משתתפים)
  {
    id: 'bina-2026-11-16-rebirthing-haim',
    type: 'workshop',
    titleHe: 'ריברסינג עם חיים (מוגבל ל-12 משתתפים)',
    titleEn: 'Rebirthing Breathwork Session with Haim (Limited to 12 Participants)',
    descriptionHe: `מסע נשימה עמוק בבית בינ"ה בגואה 🌬️🌿
סשן ריברסינג (נשימה מעגלית מחוברת) בהנחיית חיים — מרחב בטוח ועוטף לשחרור מטענים רגשיים, פתיחת הלב וחיבור לאנרגיית חיים חדשה.

⚠️ שימו לב: המפגש מוגבל ל-12 משתתפים בלבד כדי לשמור על מרחב אינטימי ומדויק — מהרו לשריין מקום באתר!`,
    descriptionEn: `Deep Rebirthing breathwork journey at Beit BINA Goa facilitated by Haim. Strictly limited to 12 participants — advance registration required.`,
    area: 'Palolem',
    locationDetailsHe: 'מתחם בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Hub, South Goa',
    hostName: 'חיים · בית בינ"ה',
    hostNameEn: 'Haim · Beit BINA',
    hostRoleHe: 'מנחה ריברסינג וכתיבה בבית בינ"ה',
    hostRoleEn: 'Rebirthing & Writing Facilitator',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'FREE',
    audience: 'adults',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'ריברסינג', 'נשימה', 'חיים', 'Rebirthing'],
    rsvpCount: 9,
    date: '2026-11-16',
    dayOfWeek: 1, // Monday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '20:30',
    endTime: '22:30',
  },

  // 3. יום שלישי 17.11 | 10:00 — אימון קליסטניקס (משקל גוף) עם אוריאל וירין
  {
    id: 'bina-2026-11-17-calisthenics-tue',
    type: 'workshop',
    titleHe: 'אימון קליסטניקס (משקל גוף) עם אוריאל וירין',
    titleEn: 'Bodyweight Calisthenics Workout with Uriel & Yarin (Tuesday)',
    descriptionHe: `בוקר של כוח ותנועה בבית בינ"ה בגואה! 🤸‍♂️
אימון קליסטניקס (משקל גוף) מודרך עם אוריאל וירין — חיזוק פלג גוף עליון וליבה, שליטה בתנועה, גמישות ואנרגיה מעולה לפתיחת יום שלישי. מתאים לכל הרמות.

מוזמנים להירשם מראש באתר!`,
    descriptionEn: `Morning bodyweight Calisthenics workout with Uriel & Yarin at Beit BINA Goa. Suitable for all fitness levels.`,
    area: 'Palolem',
    locationDetailsHe: 'מתחם בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Hub, South Goa',
    hostName: 'אוריאל וירין · בית בינ"ה',
    hostNameEn: 'Uriel & Yarin · Beit BINA',
    hostRoleHe: 'מנחי תנועה וקליסטניקס בבית בינ"ה',
    hostRoleEn: 'Movement & Calisthenics Facilitators',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'FREE',
    audience: 'adults',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'קליסטניקס', 'משקל גוף', 'אוריאל וירין', 'כושר'],
    rsvpCount: 15,
    date: '2026-11-17',
    dayOfWeek: 2, // Tuesday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '10:00',
    endTime: '11:30',
  },

  // 4. יום שלישי 17.11 | 21:00 — משחקי קופסה בגג שלנו – קאטן, היטסטר, קלפים, אליאס ועוד
  {
    id: 'bina-2026-11-17-board-games',
    type: 'event',
    titleHe: 'משחקי קופסה בגג שלנו – קאטן, היטסטר, קלפים, אליאס ועוד',
    titleEn: 'Rooftop Board Games Night — Catan, Hitster, Alias, Cards & More',
    descriptionHe: `ערב משחקי קופסה בגג של בית בינ"ה בגואה! 🎲🌙
עולים לגג לערב קהילתי כיפי, מצחיק ותחרותי עם כל המשחקים הכי שווים: קאטן (Catan), היטסטר (Hitster), אליאס (Alias), משחקי קלפים ועוד המון הפתעות.
אפשר להגיע לבד או עם חברים ולהצטרף לשולחנות המשחק!

הירשמו מראש באתר כדי שנדע להתארגן בהתאם.`,
    descriptionEn: `Rooftop board games night at Beit BINA Goa! Join us for Catan, Hitster, Alias, card games, music, and great company.`,
    area: 'Palolem',
    locationDetailsHe: 'הגג של בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Rooftop, South Goa',
    hostName: 'בית בינ"ה בגואה',
    hostNameEn: 'Beit BINA Goa',
    hostRoleHe: 'הבית של היהדות הישראלית · מרחב הל"ב',
    hostRoleEn: 'Beit BINA Goa Team',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'FREE',
    audience: 'all',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'משחקי קופסה', 'קאטן', 'היטסטר', 'אליאס'],
    rsvpCount: 20,
    date: '2026-11-17',
    dayOfWeek: 2, // Tuesday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '21:00',
    endTime: '23:30',
  },

  // 5. יום רביעי 18.11 | 10:00 — כתיבת סיפור חיים עם חיים
  {
    id: 'bina-2026-11-18-life-story-writing',
    type: 'workshop',
    titleHe: 'כתיבת סיפור חיים עם חיים',
    titleEn: 'Life Story & Autobiographical Writing Workshop with Haim',
    descriptionHe: `בוקר של כתיבה, זיכרון ומשמעות בבית בינ"ה בגואה ✍️📖
סדנת "כתיבת סיפור חיים" בהנחיית חיים — מפגש מונחה שמעניק השראה וכלים לתעד תחנות משמעותיות במסע שלנו, רגעים מכוננים, דמויות שהשפיעו עלינו והסיפור האישי שאנחנו כותבים כאן ועכשיו.
אין צורך בניסיון קודם בכתיבה — מומלץ להביא מחברת ועט.

ההשתתפות בהרשמה מראש באתר!`,
    descriptionEn: `Guided autobiographical & life-story writing workshop with Haim at Beit BINA Goa. No prior writing experience needed.`,
    area: 'Palolem',
    locationDetailsHe: 'מתחם בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Hub, South Goa',
    hostName: 'חיים · בית בינ"ה',
    hostNameEn: 'Haim · Beit BINA',
    hostRoleHe: 'מנחה כתיבה וריברסינג בבית בינ"ה',
    hostRoleEn: 'Writing & Breathwork Facilitator',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'FREE',
    audience: 'all',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'כתיבה', 'סיפור חיים', 'חיים', 'סדנת כתיבה'],
    rsvpCount: 12,
    date: '2026-11-18',
    dayOfWeek: 3, // Wednesday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '10:00',
    endTime: '12:00',
  },

  // 6. יום חמישי 19.11 | 10:00 — אימון קליסטניקס (משקל גוף) עם אוריאל וירין
  {
    id: 'bina-2026-11-19-calisthenics-thu',
    type: 'workshop',
    titleHe: 'אימון קליסטניקס (משקל גוף) עם אוריאל וירין',
    titleEn: 'Bodyweight Calisthenics Workout with Uriel & Yarin (Thursday)',
    descriptionHe: `בוקר חמישי של כוח ותנועה בבית בינ"ה בגואה! 🤸‍♂️
אימון קליסטניקס (משקל גוף) נוסף השבוע עם אוריאל וירין — חיזוק, גמישות, שליטה בגוף ואנרגיה גבוהה לקראת סוף השבוע. מתאים למתחילים ולמתקדמים.

מוזמנים להירשם מראש באתר!`,
    descriptionEn: `Thursday morning bodyweight Calisthenics workout with Uriel & Yarin at Beit BINA Goa. Suitable for all levels.`,
    area: 'Palolem',
    locationDetailsHe: 'מתחם בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Hub, South Goa',
    hostName: 'אוריאל וירין · בית בינ"ה',
    hostNameEn: 'Uriel & Yarin · Beit BINA',
    hostRoleHe: 'מנחי תנועה וקליסטניקס בבית בינ"ה',
    hostRoleEn: 'Movement & Calisthenics Facilitators',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'FREE',
    audience: 'adults',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'קליסטניקס', 'משקל גוף', 'אוריאל וירין', 'כושר'],
    rsvpCount: 14,
    date: '2026-11-19',
    dayOfWeek: 4, // Thursday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '10:00',
    endTime: '11:30',
  },

  // 7. יום חמישי 19.11 | 20:30 — הרצאה בנושא טיפשות בהנחיית דורון שדה
  {
    id: 'bina-2026-11-19-lecture-doron-sadeh',
    type: 'event',
    titleHe: 'הרצאה בנושא טיפשות בהנחיית דורון שדה',
    titleEn: 'Evening Lecture: On Stupidity — Facilitated by Doron Sadeh',
    descriptionHe: `ערב מחכים, שנון ומעורר מחשבה בבית בינ"ה בגואה! 💡🎤
מוזמנים ומוזמנות להרצאה מרתקת בנושא "טיפשות" בהנחיית דורון שדה — מבט פילוסופי, פסיכולוגי והומוריסטי על טעויות אנוש, הטיות חשיבה, בחירות לא רציונליות ומה אפשר ללמוד מהרגעים שבהם כולנו פועלים בלי לחשוב עד הסוף.

הכניסה חופשית בהרשמה מראש באתר!`,
    descriptionEn: `Thought-provoking and witty evening lecture on the philosophy and psychology of human stupidity, facilitated by Doron Sadeh at Beit BINA Goa.`,
    area: 'Palolem',
    locationDetailsHe: 'מתחם בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Hub, South Goa',
    hostName: 'דורון שדה · בית בינ"ה',
    hostNameEn: 'Doron Sadeh · Beit BINA',
    hostRoleHe: 'מרצה ומנחה בבית בינ"ה',
    hostRoleEn: 'Guest Lecturer @ Beit BINA',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'FREE',
    audience: 'all',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1508672019048-805c876b67e2?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'הרצאה', 'דורון שדה', 'תרבות', 'פילוסופיה'],
    rsvpCount: 24,
    date: '2026-11-19',
    dayOfWeek: 4, // Thursday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '20:30',
    endTime: '22:15',
  },

  // 8. יום שישי 20.11 | 18:30 — קבלת שבת ישראלית חילונית וסעודה מפנקת (הרשמה ותשלום בקישור חיצוני)
  {
    id: 'bina-2026-11-20-kabbalat-shabbat',
    type: 'event',
    titleHe: 'קבלת שבת ישראלית חילונית וסעודה מפנקת',
    titleEn: 'Israeli Secular Kabbalat Shabbat & Festive Community Dinner @ Beit BINA',
    descriptionHe: `מקבלים את השבת יחד בבית בינ"ה בגואה! 🍷🥂
מוזמנים ומוזמנות לקבלת שבת ישראלית חילונית מרגשת עם שירה משותפת, טקסטים מעוררי השראה, הדלקת נרות, חלות טריות וסעודת שישי עשירה ומפנקת סביב שולחנות ארוכים.

מחכים לראותכם בבית בינ"ה! ❤️
🔗 הרשמה ותשלום מראש לארוחת שישי בקישור:
https://bit.ly/47elZLv`,
    descriptionEn: `Join us at Beit BINA Goa for an Israeli secular Kabbalat Shabbat with singing, blessings, and a lavish Friday night dinner.
Pre-registration & payment required: https://bit.ly/47elZLv`,
    area: 'Palolem',
    locationDetailsHe: 'מתחם בית בינ"ה בגואה',
    locationDetailsEn: 'Beit BINA Hub, South Goa',
    websiteUrl: BEIT_BINA_PAYMENT_URL,
    externalRegistrationUrl: BEIT_BINA_PAYMENT_URL,
    hostName: 'בית בינ"ה בגואה',
    hostNameEn: 'Beit BINA Goa',
    hostRoleHe: 'הבית של היהדות הישראלית · מרחב הל"ב',
    hostRoleEn: 'Home of Israeli Judaism in Goa',
    hostPhone: '+972-52-478-0033',
    preferredContactLang: 'he',
    priceAmount: 0,
    priceCurrency: 'CONTACT',
    audience: 'all',
    ingestionSource: 'web',
    imageUrl:
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&q=80&w=1000',
    tags: ['בית בינ"ה', 'קבלת שבת', 'ארוחת שישי', 'קהילה', 'Shabbat'],
    rsvpCount: 45,
    date: '2026-11-20',
    dayOfWeek: 5, // Friday
    weekCycle: 'all',
    isBeitBina: true,
    startTime: '18:30',
    endTime: '22:00',
  },
];
