# LUZ Goa — יומן משימות חי (`TASKS.md`)

> קובץ זה מתעדכן אוטומטית בסיום כל משימה.

---

## כללים קשיחים ומחייבים (Hard Constraints)
1. **איסור שליחת הודעות וואטסאפ לקבוצות חיצוניות:** לעולם לא לשלוח הודעות לאף קבוצה מלבד `Youth center parents` (`120363430775078450@g.us`) ללא אישור מפורש מהמשתמש. הסקרייפר הוא Read-Only מוחלט.
2. **הפרדת קבוצת מרכז הנוער מסקרייפינג:** קבוצת `Youth center parents` (`120363430775078450@g.us`) נמצאת ב-`EXCLUDED_GROUPS` של הסקרייפר ולעולם לא נסרקת למאגר הציבורי.
3. **מנעול שעות שקטות (Quiet Hours Lock):** אין לשלוח הודעות וואטסאפ בין השעות `22:00–08:00` שעון הודו (`Asia/Kolkata`).
4. **מצב בקרת תוכן (`moderation_queue`):** כל פריט שנקלט מהקבוצות נשמר כ-`status: "pending"` ב-`/envs/prod/moderation_queue` וב-CRM (`luzschedu@gmail.com`) ואינו מתפרסם אוטומטית לאתר ללא אישור.
5. **כתובת האתר הקנונית:** תמיד `https://www.wado.world/` (עם הפניה מ-`https://wado.world/`, לעולם לא `github.io`).
6. **עלות $0:** כל האוטומציות רצות ב-GitHub Actions או מקומית, ללא שרתים בתשלום.
7. **בידוד סביבות ו-Sessions:** שימוש אך ורק בחשבון הוואטסאפ הייעודי של LUZ (`.wa-luz-session` / `LUZ_WA_SESSION_GZ_B64`), בנפרד מ-PodKids.

---

## משימות שהושלמו לאחרונה (Completed)
- [x] **2026-12-04 | עדכון שעות טורניר טניס השולחן במתנ"ס (`src/data/youthCenterEvents.ts`, `src/components/YouthCenterView.tsx`):**
  - עודכנו שעות האירוע `yc-2026-12-12-table-tennis-tournament`: **שבת 12.12 החל מ-15:30** ו**ראשון 13.12 החל מ-10:00** (בתיאורים הדו-לשוניים, ב-`customScheduleHe`/`customScheduleEn`, ב-`startTime`, ובבאנר טופס ההרשמה).
- [x] **2026-12-03 | הוספת הילה (`goelhila@gmail.com`) כמנהלת מתנ"ס בלבד ושליחת הודעת וואטסאפ מהבוט (`src/config/firebase.ts`, `firestore.rules`):**
  - נוספה הילה לרשימת `AUTHORIZED_YOUTH_CENTER_ADMIN_EMAILS` ב-`src/config/firebase.ts` ולפונקציית `isYouthCenterAdmin()` ב-`firestore.rules`, עם גישה מוגבלת למרכז הנוער בלבד (בדומה לנוי ולאושרי, ללא גישה לניהול הכללי או לסביבת TEST).
  - נשלחה להילה הודעת וואטסאפ מהבוט של WADO (`84899274378`) למספר `972543326740` (ID: `3EB0EC0947BE4A8C52C3A4`) עם קישור כניסה ישיר (`https://www.wado.world/?tab=youth_center&admin=1`) והסבר על העריכה והתזכורות האוטומטיות, ותועדה בגיליון Google Sheets (`Whatsapp Messages`).
- [x] **2026-12-02 | הוספת אירוע "טורניר טניס שולחן קהילתי 🏓" למתנ"ס וטופס הרשמה ייעודי ב-4 חלקים (`src/data/youthCenterEvents.ts`, `src/components/YouthCenterView.tsx`, `src/types/luz.ts`):**
  - נוסף האירוע `yc-2026-12-12-table-tennis-tournament` (`Community Table Tennis Tournament 🏓`) לשבת 12.12 וראשון 13.12 בשעות `10:00–13:00` (₹200 לשחקן, חינם לחברי מועדון הנוער, הרשמה נסגרת ב-10.12).
  - נבנה טופס הרשמה ייעודי דו-לשוני (`EN` + `HE`) ב-4 סעיפים: (1) פרטי שחקן (שם מלא, תאריך לידה, קבוצת גיל `Kids 8–10 / Youth 11–16 / Adults (over 16)`, רמת משחק `Beginner / Intermediate / Advanced`, והשאלת מחבט), (2) פרטי קשר (טלפון/וואטסאפ ואימייל), (3) פרטי הורה (למתחת לגיל 18), (4) תשלום (חבר מועדון נוער חינם / ₹200), ומסך אישור ייעודי.
  - תוקנו פונקציות תצוגת החודש ב-`YouthCenterView.tsx` לתמיכה בכל 12 החודשים (כולל דצמבר), והורחבו הסנכרון ל-Google Sheets (כולל כל השדות ב-Webhook + טאב ייעודי `Table_Tennis_Tournament` עם עמודה לכל שדה ב-`appsScriptTemplate.ts` ו-`google-apps-script-luz-alerts.gs`), הזמנות Firestore וייצוא ה-CSV לכלל שדות הטורניר.
- [x] **2026-12-01 | תיקון שגיאת Baileys `code=405` ושליחת עדכון Business Studio ל-Wado - operations:** הותקן `@whiskeysockets/baileys@7.0.0-rc14` מקומית, ועודכן [luz-community-daemon.cjs](file:///c:/Antigravity/GOA/scripts/luz-community-daemon.cjs) להשתמש ב-`fetchLatestWaWebVersion()` הדינמי (`2.3000.1056658690`) כדי לפתור את שגיאת ה-`405`. נשלחה ההודעה באנגלית על מודול ה-Business Studio לקבוצת `Wado - operations` (ID: `3EB0FA78FEC648F32BAC45`) ונרשמה ב-Google Sheets.
- [x] **2026-12-01 | הקשחת אבטחת מידע, Validation בוויזארד, הצגת קישור לדף נחיתה והתראת WADO Operations:** נוספה ולידציה קשיחה לפני מעבר בין שלבי הוויזארד ב-[BusinessPageStudioView.tsx](file:///c:/Antigravity/GOA/src/components/BusinessPageStudioView.tsx), כרטיס קישור ישיר לדף הנחיתה לאחר שמירה (`?tab=businesses&biz=...`), התראה אוטומטית ל-`Wado - operations` דרך [referralAndAlerts.ts](file:///c:/Antigravity/GOA/src/utils/referralAndAlerts.ts) ו-[luz-community-daemon.cjs](file:///c:/Antigravity/GOA/scripts/luz-community-daemon.cjs), הקשחת העלאת תמונות (Magic Bytes, JPG/PNG/WebP בלבד, מגבלת 5MB ודחיסה ≤120KB) ו-`sanitizeSafeUrl` ב-[securityGuard.ts](file:///c:/Antigravity/GOA/src/utils/securityGuard.ts), בידוד מלא של אירועים לפי `authorizedBusinessId` ב-[App.tsx](file:///c:/Antigravity/GOA/src/App.tsx) וב-[EventsManagerView.tsx](file:///c:/Antigravity/GOA/src/components/EventsManagerView.tsx), והקשחת [firestore.rules](file:///c:/Antigravity/GOA/firestore.rules) (חסימת שינוי עצמי של בילינג ותמונות/קישורים לא מאובטחים).
- [x] **2026-11-30 | הקמת מודול Business Landing Page Studio בשירות עצמי (תחת מגבלות הבילינג):** נבנה [BusinessPageStudioView.tsx](file:///c:/Antigravity/GOA/src/components/BusinessPageStudioView.tsx) המאפשר לעסקים חדשים וקיימים להקים ולערוך דף נחיתה דו-לשוני ב-4 שלבים (פרטי עסק + דחיסת והעלאת תמונות בצד לקוח ב-$0, מיקום וקישורים, מחירון שירותים + יומן תורים Calendly לעסקי שירות/חוגים, והקמת אירועים עם זמינויות תחת מכסת ה-Freemium של 5 אירועים/חודש), כולל תצוגה מקדימה חיה, נעילת הפעלת הדף הציבורי עד לאישור תשלום ₹1,000 באדמין (`🔔 ביקש דף נחיתה`), וחיבור מלא מ-[App.tsx](file:///c:/Antigravity/GOA/src/App.tsx), [BusinessesView.tsx](file:///c:/Antigravity/GOA/src/components/BusinessesView.tsx), [PricingView.tsx](file:///c:/Antigravity/GOA/src/components/PricingView.tsx) ו-[AdminView.tsx](file:///c:/Antigravity/GOA/src/components/AdminView.tsx).
- [x] **2026-11-24 | הפרדת טאב `Homes` ייעודי והוצאת אירועי המתנ"ס מהלוח הראשי:** אירועי המתנ"ס (`isYouthCenter` / `yc-`) הוצאו מ-[ExploreView.tsx](file:///c:/Antigravity/GOA/src/components/ExploreView.tsx) ונשארו רק בטאב `Youth Center Goa`. הלוח הראשי פוצל ב-[App.tsx](file:///c:/Antigravity/GOA/src/App.tsx) לשני טאבים נפרדים: `Schedule` (`explore`) ו-`Homes` (`homes`, `?tab=homes`), כולל עדכון [ScrollCraftHero.tsx](file:///c:/Antigravity/GOA/src/components/ScrollCraftHero.tsx) ו-[seoAndSchema.ts](file:///c:/Antigravity/GOA/src/utils/seoAndSchema.ts).
- [x] **2026-11-24 | הגבלת דפי נחיתה ל-15 עסקי הליבה (6 מקומיים + 9 Tier 1 בינלאומיים) והסרת יומן Calendly ממסעדות ותחבורה:** עודכן `hasDedicatedLandingPage` ב-`billingPlans.ts` (דף נחיתה רק ל-15 עסקי הליבה או לבעלי `setupFeePaid`/`isFoundingPartner`), הוסר יומן בחירת שעות מ-`food_culinary` ו-`transport_local` ב-`availabilityEngine.ts` (ומ-Chana ב-`tier1Businesses.ts`), עודכן `businesses-sync.json` (15 דפי נחיתה), ונוסף כפתור `Landing Page` מהיר ב-`AdminView.tsx`.
- [x] **2026-11-24 | ניקוי מיתוג מלא מ-LUZ ל-WADO בכל דפי האתר והממשקים (`src/App.tsx`, `src/components/AdminView.tsx`, `src/components/BenBotView.tsx`, `src/components/BookingModal.tsx`, `src/components/EventsManagerView.tsx`, `src/components/ProviderView.tsx`, `src/components/YouthCenterView.tsx`, `src/utils/clickAnalytics.ts`, `src/utils/calendarAndParser.ts`, `src/utils/referralAndAlerts.ts`, `src/utils/seoAndSchema.ts`):**
  - הוחלף `LUZ Goa` בפוטר של האתר ב-`WADO`, ונוקו כל המופעים הגלויים למשתמש של `LUZ` ו-`goa.luz.community` בכל הטאבים, המודאלים, הבוט "בן", דוחות החשיפה לוואטסאפ, זימוני `.ics`, ה-Host Portal וממשק האדמין ל-`WADO` / `https://www.wado.world`.
  - נבנה ונפרס בהצלחה ל-Firebase Hosting (`https://www.wado.world/`).
- [x] **2026-11-24 | תכנון והטמעת מערך ה-Billing והתמחור של WADO (החל מ-01.12.2026), דף Pricing ייעודי, אכיפת מכסת 5 אירועים, SEO אישי לכל עסק והודעה ל-`Wado - operations` (`src/utils/billingPlans.ts`, `src/components/PricingView.tsx`, `src/components/EventsManagerView.tsx`, `src/components/AdminView.tsx`, `src/utils/seoAndSchema.ts`, `src/types/luz.ts`, `src/App.tsx`, `public/sitemap.xml`):**
  - הוגדר מודל התמחור והגבייה (מזומן/UPI/העברה ידנית): **₹1,000 הקמת דף נחיתה דו-לשוני** מה-1.12.2026 (0% עמלה, `Calendly`, לידים `#WADO-XXXX`, `Host Studio`, `Reply Radar`), לצד **Starter Freemium** (עד 5 אירועים חינם בחודש), **Partner Pro** (₹999/חודש או ₹3,500 לעונה · עד 20 אירועים), ו-**Flagship Venue** (₹2,499/חודש או ₹8,500 לעונה · ללא הגבלה).
  - הוקם דף תמחור מלא ודו-לשוני באתר (`https://www.wado.world/?tab=pricing` + טאב `תמחור ופרסום` + סנכרון ל-`sitemap.xml`).
  - הוטמעה אכיפת מכסת 5 אירועים/חודש ומד ניצול ב-`EventsManagerView` (Host Studio) עם קישור שדרוג ידני לוואטסאפ, וכן בורר מסלול (`Free` / `Pro` / `Venue`) באדמין (`AdminView`).
  - שודרג `seoAndSchema.ts` להפקת `title`, `description`, `og:url`, `og:image`, `canonical` ו-`Schema.org/LocalBusiness` (כולל `sameAs` ו-`makesOffer`) ייעודיים לכל עסק (`?biz=`).
  - נבנה ונפרס ל-Firebase Hosting (`https://www.wado.world/?tab=pricing`), ונשלחה הודעת הסבר מלאה באנגלית לקבוצת **`Wado - operations`** (`Msg ID: 3EB095A0BC22E3EF1A72B0`).
- [x] **2026-11-22 | סגירת מאגר ה-GitHub למצב פרטי לאחר השלמת הפריסה (`naorbo/luz-goa` -> PRIVATE):**
  - לאחר השלמת חיבור הפריסה בענן, מאגר ה-Git הרשמי `https://github.com/naorbo/luz-goa` הוחזר למצב **פרטי (PRIVATE)** למען אבטחה מקסימלית של קוד המערכת.
- [x] **2026-11-21 | מנגנון ניהול סטטוס Onboarding לספקים בדף האדמין (`Pre-Onboarded` / `Active Partner` / `Paused`), מעקב פעילות אחרונה וכפתור העתקת הודעת Onboarding מותאמת אישית (`src/types/luz.ts`, `src/components/AdminView.tsx`, `src/App.tsx`, `src/utils/referralAndAlerts.ts`):**
  - הוספת שדות `onboardingStatus` (`pre_onboarded` | `active_partner` | `paused`), `onboardedAt` ו-`lastProviderLoginAt` ל-`CommunityBusiness`.
  - בטאב **`פעילות ספקים ושיוך מיילים`** ב-`AdminView` נוספו: תגית ובורר סטטוס לכל עסק, תצוגת חותמת זמן של הפעילות/התחברות האחרונה של הספק, כרטיס KPI של מספר השותפים המאומתים, וכפתור **`הודעת Onboarding`** המעתיק בלחיצה אחת מדריך הצטרפות באנגלית מותאם אישית לעסק (כולל קישור לדף העסק ול-Host Studio).
  - שדרוג אוטומטי: ברגע שבעל עסק מתחבר לראשונה (באמצעות Google Sign-In או קוד העסק שלו), המערכת מעדכנת אוטומטית את `lastProviderLoginAt` ומעבירה את הסטטוס שלו מ-`pre_onboarded` ל-`active_partner`.
  - חיבור לצינור ההתראות (`referralAndAlerts.ts`): רק ספק בסטטוס `active_partner` מסומן כ-`onboarded: true` מול הבוט.
- [x] **2026-11-20 | ויסות והפחתת תדירות ההודעות ב-`Wado | Discovry & Moderation Queue` באמצעות מנגנון Batch Digest לצד המשך תיעוד מלא ב-Google Sheets (`scripts/luz-community-daemon.cjs`):**
  - **הורדת רעש ותדירות בוואטסאפ:** הוחלף שיגור מיידי של כל הודעה בודדת בקבוצת ה-Discovery במנגנון אצוות חכם (`pendingDiscoveryQueue`). פריטים חדשים שנקלטים מהסקרייפר מאוגדים כעת ונשלחים במבנה מרוכז (Digest) של עד 4 פריטים או כל שעתיים (ובשעות קבועות `08:30`, `11:30`, `15:30`, `19:30 IST`), מה שמונע הצפה של עשרות התראות ביום והופך את הקבוצה למרוכזת ונוחה לבקרה.
  - **שער איכות (Quality Gate):** הוגדרה דרישה לסיגנל מידע ממשי (טלפון שחולץ, מחיר נקוב, אזור ספציפי או פירוט מעל 95 תווים) כדי להעפיל להתראה בוואטסאפ, תוך סינון פוסטים שוליים וקצרים.
  - **המשך תיעוד 100% מהעסקים וההודעות ב-Google Sheets:** פונקציית `syncCommunityMessageToSheets` ממשיכה לפעול ללא שינוי ומסנכרנת בזמן אמת כל הודעה וספק חדש לגיליון הרשמי (`Community_Messages` בגיליון `1Wy_m63Rrsux7XIpn_gpVPQufGWvbYKOu0YAPZzuLW6k`).
  - **נקודת קצה לשחרור יזום ומעקב:** נוסף נתיב `GET/POST /webhook/discovery-flush` לשחרור ידני של התור לפי דרישה, ונוספו נתוני התור (`pendingDiscoveryQueueCount`, `discoveryBatchConfig`) לממשק `/health`.
- [x] **2026-11-20 | הפקת ושליחת סיכום מודיעין קהילתי יומי באנגלית לקבוצת `Wado - operations` ואימות סנכרון ספקים ל-Google Sheets:**
  - נשלח סיכום מקיף של כל קבוצות דרום גואה לקבוצת הוואטסאפ המורשית `Wado - operations` (`120363433315035290@g.us`, מזהה הודעה: `3EB000043C06E4A7D34F43`).
  - הסיכום כלל התראת בטיחות ובריאות דחופה (אזהרת הקהילה מפני מרפאת "5 Elements"), אירועי סופ"ש (פסטיבל Jungle Jam בשבת), אקסטטיק דאנס ב-The Wave ו-The Mount, מודעות דיור עדכניות בקנאקונה וסדולקסם, ומידע לוגיסטי.
  - אומת סנכרון רציף של הודעות וספקי קהילה לגיליון Google Sheets הרשמי (`Community_Messages` בגיליון `1Wy_m63Rrsux7XIpn_gpVPQufGWvbYKOu0YAPZzuLW6k`) בזמן אמת.
- [x] **2026-11-20 | באנר Cookies, תקנון והסרת אחריות מלאה ותיבת סימון חובה בכל הרשמה (`src/components/LegalCompliance.tsx`, `src/components/BookingModal.tsx`, `src/components/CalendlySlotPicker.tsx`, `src/components/BeitBinaView.tsx`, `src/components/YouthCenterView.tsx`, `src/App.tsx`):**
  - הוטמע באנר אישור Cookies (`CookieConsentBanner`) השומר את בחירת המשתמש ב-`localStorage` (`אישור הכל` / `הכרחיים בלבד`) ומקשר לתקנון המלא.
  - נכתב תקנון והסרת אחריות דו-לשוני מלא (`TermsDisclaimerModal`) המבהיר במפורש כי **הפלטפורמה אינה אחראית על טיב השירות, בטיחותו או זמינותו**, וכי בכל מקרה של תקלה, נזק או בעיה — **ספק השירותים העצמאי אחראי לכך בלבד ולא הפלטפורמה**, כולל קישור קבוע בפוטר האתר.
  - הוטמעה תיבת סימון חובה (`TermsConsentCheckbox` — סימון `V`) בכל 4 מסלולי ההרשמה וההזמנה באתר (`BookingModal`, `CalendlySlotPicker`, `BeitBinaView`, `YouthCenterView`), החוסמת שליחת טופס עד לאישור התקנון.
  - נבנה ונפרס בהצלחה ל-Firebase Hosting (`https://www.wado.world/`).
- [x] **2026-11-19 | תיקון באג גלילה באצבע אחת בנייד (`src/base.css`, `index.html`, `src/App.tsx`):**
  - הוחלף `overflow-x: hidden` כפול על `html` ו-`body` (ועל המעטפת הראשית ב-`App.tsx`) ב-`overflow-x: clip`, והוסרה נעילת `overscroll-behavior-y: none` שהפכה את `body` למיכל גלילה מתחרה שחסם גלילת אצבע אחת במובייל.
  - נוסף `-webkit-overflow-scrolling: touch;` על `body`, נבנה ונפרס ל-`https://www.wado.world/`.
- [x] **2026-11-19 | ביקורת אנליטיקה חיה, תיקון `firestore.rules` לתיעוד קליקים ושליחת דוח תובנות ל-`Wado - operations` (`firestore.rules`):**
  - בוצעה שליפה חיה של נתוני Production מ-Firestore ומה-Daemon ב-Render: **11 הזמנות מאושרות** (8 במרכז הנוער כולל הרשמה מהיום 19.11, 2 ב-`The Sanctuary Sauna & Ice Bath`, ו-1 בבית בינ"ה), **3 הפניות רשומות**, ו-**284 הודעות קהילה** שנוטרו ב-47 השעות האחרונות (מתוכן **20 פניות חמות ב-Reply Radar** ו-**57 פריטי היצע חדשים ב-Discovery**).
  - **אותר ותוקן באג טלמטריה:** בקובץ `firestore.rules` הייתה חסרה הרשאת כתיבה לקולקציית `envs/{env}/analytics/{eventId}`, ולכן אנליטיקת הקליקים מהדפדפן נחסמה בענן (`analytics: 0`). נוספה הרשאת `create` מאובטחת (ו-`read` לאדמין בלבד) ונפרסה מיד ל-Firebase (`firebase deploy --only firestore:rules`).
  - נשלח סיכום האנליטיקה, המסקנות והתובנות לקבוצת **`Wado - operations`** (`Msg ID: 3EB0361431832ED6016DD6`, תועד גם ב-Google Sheets).
- [x] **2026-11-19 | עדכון אירוע המתנ"ס של היום (19.11) — "WHAT'S THE KNOT?!" סדנת חבלים ובנייה מעשית (`src/data/youthCenterEvents.ts`, `public/images/events/whats-the-knot-nov19.jpg`, `src/App.tsx`, `src/components/YouthCenterView.tsx`, `scripts/send-youth-volunteer-reminder.cjs`, `scripts/send-youth-reminder-via-podkids.cjs`, `public/sitemap.xml`, `src/utils/seoAndSchema.ts`):**
  - הוטמע פוסטר האירוע החדש `public/images/events/whats-the-knot-nov19.jpg` ועודכן האירוע `yc-2026-11-19-art` ליום חמישי 19.11.2026 בשעה **16:00** (`16:00–18:30`) במתנ"ס הנוער פטנם (**Patnem Youth Center**).
  - עודכנו הכותרות והפירוט המלא באנגלית ובעברית לפי הפוסטר: סדנה מעשית של קשירות חבלים ובניית מבנים יציבים (תיקון ושדרוג המבנה הקיים, בניית תא השירותים החדש, עבודה על שער הכניסה, והתנסות בקשר ראש טורקי ככל שהזמן יאפשר).
  - שודרג מנגנון המיזוג ב-`App.tsx` וב-`YouthCenterView.tsx` כך שעדכון `updatedAt` ב-Seed דורס אוטומטית גרסאות ישנות מ-`localStorage` / Firestore תוך שמירה על מתנדבים ונרשמים קיימים.
  - סונכרנו סקריפטי התזכורות (`send-youth-volunteer-reminder.cjs` ו-`send-youth-reminder-via-podkids.cjs`), רוענן `sitemap.xml` ל-`2026-11-19`, ונפרס ל-Production ב-`https://www.wado.world/?tab=youth_center`.
- [x] **2026-11-17 | אוטומציית סנכרון חיה (`$0`) מ-`wado.world` אל Google Sheets (`scripts/generate-businesses-sync.mjs`, `scripts/build-environments.mjs`, `scripts/google-apps-script-wado-businesses-sync.gs`, `public/businesses-sync.json`):**
  - הוטמע מחולל פיד אוטומטי בתוך תהליך ה-`build` המייצא את כל 46 העסקים, שיוך לקבוצות (`Tier 1 International`, `6 Local Featured Showcase`, `Israeli / Community Business`), סטטוס דף נחיתה ייעודי, כמות אירועים ושירותים אל `https://www.wado.world/businesses-sync.json`.
  - נכתב סקריפט Google Apps Script מוכן להדבקה בגיליון (`1qJR40okiwHjtzP4GQkluTHfnoimFoEoxsa6-fGd48vs`) היוצר ומעדכן אוטומטית כל שעה (וגם בלחיצת כפתור מתוך תפריט `🌴 WADO Sync`) את הטאבים `Israeli & Local Businesses` ו-`WADO Live Catalog (All)`.
- [x] **2026-11-17 | הקמת דפי נחיתה Tier 1 (9 עסקים בינלאומיים + שדרוג צ׳אנה ומור) ושדרוג Daemon הוואטסאפ (`src/data/tier1Businesses.ts`, `src/data/prodData.ts`, `scripts/luz-community-daemon.cjs`):**
  - הוקמו דפי נחיתה דו-לשוניים מלאים (`EN` + `HE`) עם תפריטי שירותים, מפות Google, אתרים ואינסטגרם, וזמינות Calendly לכל 9 עסקי Tier 1 מה-Google Sheet: **Ciarans** (פאלולם), **Simrose Resort** (עסק דגל ראשון באגונדה!), **The Palm Trees Ayurvedic Heritage**, **Kranti Yoga Tradition**, **Bhakti Kutir**, **Art Resort**, **Cuba Patnem**, **Roundcube**, ו-**Earth Yoga Village**.
  - שודרג פרופיל **צ׳אנה (`prod-biz-chana-jachnun`)** לפרופיל Tier 1 מלא (מנת ג׳חנון חמה, מארז קפוא לאפייה ביתית, מארז משפחתי לשבת + אירוע שבת מקושר) לצד פרופיל **מור (`prod-biz-mor-mindbody-coach`)** הקיים.
  - שודרג `scripts/luz-community-daemon.cjs` עם מנוע התאמת קישורי Tier 1 חכם בתוך **Reply Radar** (`Wado | Reply radar`) + מנוע **Daily Community Digest Hook** יומי בשעה `18:30 IST` (ו-`POST /webhook/daily-digest`) השולח **אך ורק לקבוצת `Wado - operations`**, לעולם לא לקבוצות הקהילה החיצוניות.
  - נבנה ונפרס בהצלחה ל-Firebase Hosting (`https://www.wado.world/`).
- [x] **2026-11-17 | עדכון ה-Daemon (`luz-community-daemon.cjs`) ב-Render עם חוקי הניתוב ל-3 קבוצות הוואטסאפ החדשות:**
  - **קבוצה 1 (`Wado | Booking & Signups` — `120363433275918881@g.us`):** ניתוב כל התראות ההזמנות (`/webhook/booking`), הרשמות המשתמשים והמשפחות (`/webhook/signup`), קודי `#WADO-XXXX`, ואכיפת הגנת Pre-Onboarding לספקים.
  - **קבוצה 2 (`Wado | Reply radar` — `120363412273000041@g.us`):** מנוע ניתוח בזמן אמת (`analyzeAndDispatchReplyRadar`) המזהה בקשות להמלצות בקבוצות הקהילה ומנפיק הודעת הקשר + הודעת טיוטה נקייה להעתקה מהירה עם קישור עמוק רלוונטי ל-`https://www.wado.world/` (ללא שליחה אוטומטית לקבוצות חוץ).
  - **קבוצה 3 (`Wado | Discovry & Moderation Queue` — `120363431950289014@g.us`):** מנוע גילוי היצע חדש (`analyzeAndDispatchDiscovery`) שמזהה סדנאות, אירועים, וילות ושירותים חדשים, מבצע Pre-Check של 7 נקודות האיכות (שפה, טלפון, אזור, מחיר), מסנן כפילויות ומפנה לאישור ב-`?admin=1`.
  - **אבטחה וכללים רוחביים:** הכללת כל הקבוצות הפנימיות ב-`EXCLUDED_GROUPS`, תור מרכזי אחד (`pendingGroupAlerts`) המכבד מנעול שעות שקטות (`22:00–08:00 IST`), ודיווח מלא ב-`/health` ובגיליון `Whatsapp Messages`.
- [x] **2026-11-17 | הפצת תיאורי תפקיד באנגלית ל-3 קבוצות הוואטסאפ התפעוליות החדשות (`scripts/send-group-descriptions.cjs`):**
  - שליחת תיאורי תפקיד מובנים ומעוצבים באנגלית מוכנים להעתקה ל-Group Settings ישירות לתוך 3 הקבוצות החדשות שנוצרו:
    1. `Wado | Booking & Signups` (`120363433275918881@g.us`) — פיד עסקאות חי, הרשמות משתמשים ומעקב `#WADO-XXXX`. מזהה: `3EB03D025631B9E40FA62F`.
    2. `Wado | Reply radar` (`120363412273000041@g.us`) — זיהוי שאלות בקבוצות קהילה ומשלוח טיוטת תגובה מיידית עם לינק ל-`wado.world`. מזהה: `3EB01A11E9B1F3F553F056`.
    3. `Wado | Discovry & Moderation Queue` (`120363431950289014@g.us`) — שער בקרה ואישור (Quality Gate) לספקים ואירועים חדשים. מזהה: `3EB0302C284A8542542638`.
  - ההודעות נשלחו בהצלחה מחוץ לשעות השקטות (12:03 IST), וזמינות להעתקה בלחיצה אחת לתיאור הקבוצה.
- [x] **2026-11-16 | נעילת שליחת הודעות וואטסאפ לספקים טרם Onboarding, מחיקת מספר הדוגמה `+972-52-478-0033`, חיווי חוסר וואטסאפ רשמי בקבוצת `Wado - operations` ומעבר לקידומת `#WADO-XXXX` (`luz-community-daemon.cjs`, `referralAndAlerts.ts`, `CalendlySlotPicker.tsx`, `App.tsx`, `google-apps-script-luz-alerts.gs`):**
  - **חסימת שליחת הודעות וואטסאפ לספקים לפני Onboarding:** הבוט והאתר אינם שולחים שום הודעת וואטסאפ אוטומטית לספק עצמו, אלא מדווחים אך ורק לקבוצת הניהול **`Wado - operations`**.
  - **חיווי חוסר וואטסאפ רשמי:** כאשר לספק אין מספר וואטסאפ רשמי במערכת, ההודעה בקבוצת `Wado - operations` מציינת מפורשות: `⚠️ אין לספק וואטסאפ רשמי במערכת (No official WhatsApp on file)`.
  - **מחיקת מספר הדוגמה `+972-52-478-0033`:** הוסר לחלוטין מכל קבצי הקוד, הדאטה והטמפלייטים (`App.tsx`, `EventsManagerView.tsx`, `ProviderView.tsx`, `YouthCenterView.tsx`, `BeitBinaView.tsx`, `ExploreView.tsx`, `beitBinaEvents.ts`, `youthCenterEvents.ts`, `prodData.ts`, `seedData.ts`, `referralAndAlerts.ts`, `providerAuth.ts`), ונוסף סינון `stripLegacySamplePhone` שמנקה אותו גם מ-`localStorage`.
  - **קידומת `WADO` לכל הקודים המונפקים:** עודכן `CalendlySlotPicker.tsx` וכלל מנגנוני ה-Referral להנפיק קודים בפורמט `#WADO-XXXX-CAL` / `#WADO-XXXX` (כולל המרה אוטומטית ב-Apps Script וב-Daemon).
  - **אימות E2E מול ה-Apps Script החדש שנפרס:** אומתה זרימה מלאה מקצה לקצה (`WADO-5062-CAL-E2E` -> Google Sheets -> העברה אוטומטית ל-Render -> הודעה ב-`Wado - operations`).
- [x] **2026-11-16 | שליחת הודעת הכרזה חגיגית באנגלית לקבוצת `Wado - operations` על השקת הדומיין `wado.world` (`scripts/send-wado-domain-announcement.cjs`):**
  - שליחת הודעת וואטסאפ מפורטת לקבוצת הניהול `Wado - operations` (`120363433315035290@g.us`) עם עדכון על השקת הדומיין הרשמי `https://www.wado.world/` (והפניה מ-`https://wado.world/`).
  - פירוט משמעות המהלך (מיתוג גלובלי WADO המנותק ממיקום גיאוגרפי בודד, חוויית משתמש אחידה לכל האירועים, המתנ"ס והעסקים, ותשתית SEO מתקדמת) ואיחולי הצלחה לצוות בדרך החדשה.
  - נשלח בהצלחה בשעה 21:28 IST (לפני שעות שקטות 22:00–08:00 IST), מזהה הודעה: `3EB0AF650C87818FF89A6B`, כולל תיעוד אוטומטי בגיליון Google Sheets תחת `Whatsapp Messages`.
- [x] **2026-11-16 | חיבור דומיין רשמי `wado.world` ו-`www.wado.world` לפיירבייס, הנפקת תעודת SSL ועדכון כללי של ה-SEO וה-Canonical (`src/config/brand.ts`, `index.html`, `public/sitemap.xml`, `public/robots.txt`, `src/utils/seoAndSchema.ts`, `GEMINI.md`, `MEMORY.md`):**
  - חיבור הדומיין `wado.world` שנרכש ב-GoDaddy ל-Firebase Hosting באמצעות אימות TXT `_acme-challenge` ורשומת A `199.36.158.100`, מחיקת כתובות החנייה הישנות של GoDaddy.
  - הגדרת שרשרת דומיינים: `https://wado.world` מפנה אוטומטית (301 Redirect) ל-`https://www.wado.world/`, שניהם מאובטחים בתעודת SSL של Google Trust Services.
  - עדכון `BRAND.canonicalUrl` ו-`BRAND.shortHost` בקוד, עדכון קישורי ה-Canonical, ה-Alternate hreflang, וה-Schema.org (`Organization`, `WebSite`, `Event`, `Accommodation`, `LocalBusiness`, `FAQPage`) ב-`index.html` וב-`src/utils/seoAndSchema.ts`.
  - עדכון מפת האתר `public/sitemap.xml` ו-`public/robots.txt`.
  - עדכון כללי המערכת הקשיחים ב-`GEMINI.md` וב-`brain/memory/MEMORY.md`.
  - בנייה ופריסה סופית (`firebase deploy --only hosting`) שעברה בהצלחה מלאה.
- [x] **2026-11-16 | חקירת מקרה `#LUZ-5062-CAL`, תיקון שיגור כפול (Dual Redundancy) ושידור ההודעה לקבוצת `Wado - operations` (`src/App.tsx`, `src/utils/referralAndAlerts.ts`, `scripts/google-apps-script-luz-alerts.gs`):**
  - אותרה סיבת השורש לחוסר שליחת ההודעה עבור `#LUZ-5062-CAL`: (1) תלות בלעדית ב-Google Apps Script ללא קריאה ישירה מהדפדפן, כאשר ה-Web App של Apps Script טרם נפרס מחדש כגרסה חדשה ("New Version") או עבר Timeout מול שרת Render שהיה במצב שינה (Cold Start ב-Free Tier לוקח 40–50 שניות); (2) מספר הטלפון של העסק נקלט כ-`409` (פחות מ-8 ספרות), ולכן בוט הוואטסאפ דילג על הודעה ישירה לעסק.
  - בוצע שידור מיידי ידני של ההתראה החסרה עבור `#LUZ-5062-CAL` לקבוצת `Wado - operations` (`ok: true, sent: true`).
  - הוטמע מנגנון יתירות כפול (Dual Dispatch): הדפדפן משגר כעת את ההזמנה במקביל גם ל-Google Apps Script וגם ישירות ל-`https://wado-tcpf.onrender.com/webhook/booking` עם `keepalive: true` ואידמפוטנטיות מוחלטת (Deduplication ב-Render), כך שגם אם Apps Script נתקל בעיכוב, ההודעה מגיעה מיד.
  - תוקן ה-fallback של `providerPhone` ב-`src/App.tsx` כך שמספר קצר מ-7 ספרות (כגון `409`) מוחלף אוטומטית במספר המוקד הרשמי (`+972-52-478-0033`).
  - נבנה ונפרס בהצלחה ל-Firebase Hosting בכתובת הקנונית `https://my-luz-dc028.web.app/`.
- [x] **2026-11-16 | שיוך בעלי עסקים עם Google Sign-In (`ownerEmail` + `firestore.rules`) ודשבורד אנליטיקת ספקים (`firebase.ts`, `firestore.rules`, `clickAnalytics.ts`, `AdminView.tsx`, `App.tsx`):**
  - הוספת `ownerEmail` ל-`CommunityBusiness` + כפתור `Sign in with Google (Business Owner)` בשער המארח, המאמת את מייל בעל העסק מול `business.ownerEmail` ונועל גישה לאירועי אותו עסק בלבד.
  - אכיפה בצד השרת ב-`firestore.rules` באמצעות פונקציית `isBusinessOwner(env, bizId)` לעדכון/מחיקת אירועים של העסק ולעדכון העסק עצמו.
  - הוספת אירועי אנליטיקה ייעודיים (`provider_login_success`, `provider_login_failed`, `provider_event_create`, `provider_event_edit`, `provider_event_delete`, `provider_availability_update`, `provider_owner_email_assigned`) וטאב **`פעילות ספקים ושיוך מיילים`** בתוך `AdminView` הכולל שיוך `ownerEmail` מהיר לכל עסק ויומן פעילות חי.
- [x] **2026-11-16 | עדכון הלו"ז השבועי של בית בינ"ה בגואה לשבוע 15.11–21.11 (`beitBinaEvents.ts`, `BeitBinaView.tsx`, `App.tsx`, `seoAndSchema.ts`, `beit-bina-weekly-nov15-21.jpg`):**
  - הוטמע הפוסטר השבועי החדש (`public/images/events/beit-bina-weekly-nov15-21.jpg`) ועודכנו כל 8 אירועי השבוע (15.11–21.11): שני (פייס יוגה וויסות מערכת העצבים עם מעיין גבסו רג׳ואן + ריברסינג עם חיים מוגבל ל-12 משתתפים), שלישי (קליסטניקס עם אוריאל וירין + משחקי קופסה בגג), רביעי (כתיבת סיפור חיים עם חיים), חמישי (קליסטניקס עם אוריאל וירין + הרצאה בנושא טיפשות עם דורון שדה), ושישי (קבלת שבת ישראלית חילונית וסעודה מפנקת עם קישור ישיר לתשלום `https://bit.ly/47elZLv`).
  - סינון אוטומטי של אירועי השבוע הקודם (`LEGACY_BEIT_BINA_EVENT_IDS`) מ-`localStorage` ו-Firestore, עדכון הודעת ההפצה לוואטסאפ, בנייה ופריסה ל-Firebase Hosting (`https://my-luz-dc028.web.app/?tab=beit_bina`).
- [x] **2026-11-16 | בדיקת E2E מלאה על Render + Apps Script והפיכת הריפו לפרטי (`naorbo/luz-goa` -> PRIVATE):**
  - אומת חיבור שרת ה-Daemon בענן (`https://wado-tcpf.onrender.com/health` -> `whatsappConnection: connected`, שעון `IST`).
  - בוצעה בדיקת E2E של הזמנה דרך Google Apps Script -> גיליון `LUZ_Referrals` -> וובהוק ל-Render -> הודעה ב-`Wado - operations` -> תיעוד בטאב `Whatsapp Messages` (`ok: true`).
  - מאגר ה-Git (`naorbo/luz-goa`) הועבר למצב **`PRIVATE`** למניעת גישת גורמים זרים.
- [x] **2026-11-16 | תיעוד הודעות וואטסאפ בטאב `Whatsapp Messages`, בידוד עריכת אירועים לכל עסק בנפרד, ומנעול שעות שקטות IST (`google-apps-script-luz-alerts.gs`, `luz-community-daemon.cjs`, `providerAuth.ts`, `EventsManagerView.tsx`, `App.tsx`):**
  - הוספת לוגיקה מלאה ב-`google-apps-script-luz-alerts.gs` וב-`luz-community-daemon.cjs` לתיעוד כל הודעת וואטסאפ יוצאת (מהבוט ומלחיצות באתר) בטאב **`Whatsapp Messages`** בגיליון `1Wy_m63Rrsux7XIpn_gpVPQufGWvbYKOu0YAPZzuLW6k`.
  - בידוד הרשאות קפדני לכל עסק (`verifyBusinessHostPasscode` ב-`providerAuth.ts` + סינון קשיח ב-`EventsManagerView.tsx` לפי `authorizedBusinessId`): כל עסק מאמת קוד אישי (4 ספרות אחרונות של הטלפון או קוד עסק ייעודי) ויכול לערוך/להוסיף **אך ורק את האירועים שלו**.
  - שימוש ב-`Intl.DateTimeFormat` (`Asia/Kolkata`, `h23`) ב-`luz-community-daemon.cjs` לאכיפה מדויקת של מנעול השעות השקטות `22:00–08:00` שעון הודו (`IST`).
- [x] **2026-11-16 | אוטומציית הזמנות לגוגל שיטס + עדכון עסק + בוט וואטסאפ לקבוצת `Wado - operations` (`App.tsx`, `BusinessProfileModal.tsx`, `luz-community-daemon.cjs`):**
  - חיבור `handleBookBusinessSlot` ו-`handleConfirmBooking` ב-`src/App.tsx` לשיגור אוטומטי של `handleTrackReferral` (`slot_booking` / `event_rsvp`) עם פרטי הלקוח, העסק, התאריך, השעה והמחיר ל-Google Apps Script -> **Google Sheets** ומייל התראה.
  - שדרוג `scripts/luz-community-daemon.cjs` עם נקודת קצה `POST /webhook/booking` ופונקציית `dispatchWadoBookingAlert` ששולחת הודעת וואטסאפ אוטומטית לקבוצת הניהול **`Wado - operations`** (`120363433315035290@g.us`) וגם הודעת עדכון ישירה למספר הוואטסאפ של העסק (בכפוף למנעול שעות שקטות `22:00–08:00 IST`).
  - שליחת הודעת העדכון באנגלית לקבוצת **`Wado - operations`** (`3EB0083EE878EE75A26149`), כולל הקישורים ל-6 העסקים, הוראות פורטל הספקים (`Luz2026`), ועדכון על התהליך הפתוח של החלפת הדומיין ל-**Wado**.
  - נבנה ונפרס ל-Firebase Hosting (`https://my-luz-dc028.web.app/`).
- [x] **2026-11-16 | פורטל ספקים ומארחים, שער סיסמה (`Luz2026`), עריכת אירועים קיימים והוספת אירועים עתידיים (`providerAuth.ts`, `App.tsx`, `EventsManagerView.tsx`, `BusinessesView.tsx`, `BusinessProfileModal.tsx`, `ExploreView.tsx`):**
  - הוטמע פורטל ספקים ומארחים מלא המאפשר לכל מארגן/ספק לערוך אירועים קיימים או להוסיף סדנאות ואירועים עתידיים עבור העסק שלו ישירות מהאתר.
  - יצירת מנגנון שער מארח (`verifyProviderPasscode` ב-`src/utils/providerAuth.ts` עם קוד ברירת-מחדל `Luz2026`), הנשמר ב-Session/Local Storage ללא צורך בהתחברות Google מורכבת.
  - ב-`BusinessProfileModal` נוספו כפתורי "עריכת אירוע" (`✏️`) עבור כל אירוע מקושר, וכפתור "+ הוספת אירוע / סדנה לעסק" (`+ Add Event / Class`) המעביר ישירות לעורך האירועים כשהוא ממולא מראש בפרטי העסק.
  - ב-`EventsManagerView` נוספה תמיכה בעריכת שמות באנגלית ללא חובת עברית, קישור אוטומטי של `businessId`, וקבלת פרמטרי `edit_event` / `add_for_biz` / `tab=events_admin` דרך ה-URL.
  - נבנה ונפרס בהצלחה ל-Firebase Hosting בכתובת הקנונית `https://my-luz-dc028.web.app` ונדחף ל-Git master (`f8b9f83`).
- [x] **2026-11-16 | הפרדת הרשאות (Super Admin מול Youth Center Admin), הוספת אושרי ושליחת הודעת וואטסאפ אישית (`firebase.ts`, `App.tsx`, `firestore.rules`):**
  - הוגדרה היררכיית תפקידים מובחנת: `isSuperAdmin` בלבד עבור `luzschedu@gmail.com` (גישה מלאה לטאבים `admin`, `events_admin`, `provider` ולסביבת ה-TEST), ו-`isYouthCenterAdmin` עבור `Oshrimiller@gmail.com` ו-`noy.lampelz@gmail.com` (הרשאות עריכה, הוספה, ניהול אירועים וצפייה ברשימות נרשמים למרכז הנוער בלבד).
  - עדכון `firestore.rules` כך שמנהלי מרכז הנוער מורשים לעדכן ולמחוק אך ורק ישויות עם `isYouthCenter == true`, ולקרוא/לנהל את קולקציות `families` ו-`bookings`.
  - בנייה ופריסה מוצלחת ל-Firebase (`firestore:rules` ו-`hosting` ב-`https://my-luz-dc028.web.app`) ודחיפה ל-Git master (`ac101a0`).
  - שליחת הודעת וואטסאפ פרטית מפורטת לאושרי (`+972 50-506-9269`) דרך סשן הוואטסאפ המקושר, הכוללת קישור כניסה ישיר, הנחיות התחברות עם חשבון Google, והסבר על הודעות התזכורת האוטומטיות להורים שנשלחות על בסיס הנתונים שיזין (ערב לפני ב-20:00 ובוקר האירוע ב-09:30).
- [x] **2026-11-16 | הקמת 6 דפי נחיתה מלאים ואירועים מקושרים לעסקים מקבוצת הוואטסאפ (`featuredBusinessesAndEvents.ts`, `prodData.ts`, `public/posters/*`, `BusinessProfileModal.tsx`, `CalendlySlotPicker.tsx`, `luz.ts`):**
  - הקמת דפי נחיתה דו-לשוניים, פוסטרים מקוריים (`public/posters/`) ואירועים/שיעורים מקושרים (`businessId`) עבור: **Gurukul Veda Life** (פטנם), **Equani Sound Meditation** (4 לוקיישנים + סדנאות), **Traditional Hatha Yoga — Pahadi Roots** (פטנם), **The Sanctuary Sauna & Ice Bath** (ג׳ונגל, א׳ 09:00–12:00), **Jnana Kanda Energy Healing** (קולום), ו-**Mor MindBody Coaching** (סשייני 1:1 של 90 דק׳).
  - שדרוג `CalendlySlotPicker` ו-`BusinessServiceOffer` לתמיכה בזמינות ייעודית **לפי סוג סשיין / אירוע** (ימים ושעות שונים לכל סוג מפגש בתוך אותו עסק), והצגת שעות פעילות מדויקות, מפות Google Maps וקישורי קבוצות וואטסאפ.
- [x] **2026-11-15 | מערכת זמינות ותיאום תורים עצמאי בסגנון Calendly לעסקים ואירועים (`availabilityEngine.ts`, `AvailabilityConfigurator.tsx`, `CalendlySlotPicker.tsx`, `BusinessProfileModal.tsx`, `BusinessesView.tsx`, `BookingModal.tsx`, `ProviderView.tsx`, `EventsManagerView.tsx`, `firestore.rules`, `App.tsx`):**
  - יצירת מנוע זמינות חי בזמן אמת (`Asia/Kolkata`) המחליף תאריכי אוקטובר קשיחים, כולל משך סשן (15–120 דק׳), זמני מעבר (Buffer), טווח ימים קדימה, ימים פעילים, חלונות שעות, ותאריכים חסומים.
  - הוספת בונה זמינות חזותי (`AvailabilityConfigurator`) לעסקים חדשים/קיימים (כולל עריכה חיה מתוך דף הנחיתה של העסק), לספקי שירות ב-`ProviderView`, ולאירועים/סדנאות ב-`EventsManagerView`.
  - הטמעת יומן תיאום עצמאי (`CalendlySlotPicker`) ישירות בדף הנחיתה של העסק (`BusinessProfileModal`), במודאל תיאום העסק (`BusinessesView`), ובתיאום אירועים/שירותים (`BookingModal`), עם נעילת משבצות ב-Firestore ומניעת הזמנה כפולה.
  - עדכון `firestore.rules` (תמיכה ב-`spaces_cafes` ומפתח עד 45 שדות) ו-`App.tsx` (`handleUpdateBusiness` + סנכרון `bookedSlots` לאירועים/שירותים).
- [x] **2026-11-13 | שדרוג ה-Daemon לענן (24/7 גם כשהמחשב סגור), שרת HTTP ו-Dockerfile (`Dockerfile`, `render.yaml`, `scripts/luz-community-daemon.cjs`):**
  - הטמעת שרת HTTP מובנה (`GET /health`, `GET /summary`, `GET /summary.json`) המציג סיכום יומי חי בדפדפן ומאפשר שמירת השרת ער ב-Free Tier.
  - תמיכה מלאה בטעינת סשן וואטסאפ מתוך משתנה סביבה (`LUZ_WA_SESSION_GZ_B64`) ללא תלות בקבצים מקומיים.
  - יצירת `Dockerfile` מותאם ל-Docker / Render / Fly / VPS וקובץ `render.yaml` לפריסה מיידית ב-1 קליק בעלות $0.
  - סקריפט אריזה ייעודי `scripts/pack-session.cjs` שמפיק את מחרוזת ה-Base64 של הסשן (`.wa-luz-session.b64`).
- [x] **2026-11-13 | הקמת Daemon מאזין 24/7 לקהילות דרום גואה וסקריפט סיכום יומי (`scripts/luz-community-daemon.cjs`, `scripts/luz-community-summary.cjs`):**
  - תהליך רקע (Daemon) מאזין קבוע ל-6 קבוצות קהילה (כולל 'הקהילה! חיים בדרום גואה❤', SGC1, House Hunt Canacona, Parents with Children).
  - שמירה מקומית אטומית ב-SQLite (`data/community_messages.sqlite`) ו-JSONL יומי לפי קטגוריות (דיור, טרמפים/משלוחים, אירועים, ילדים, מרקטפלייס, שיח כללי).
  - סקריפט סיכום יומי מובנה (`node scripts/luz-community-summary.cjs`) בפורמט Markdown בעברית.
  - הקפדה מחמירה על Guardrails: 100% Read-Only, ללא שליחת הודעות, ובידוד מוחלט של מרכז הנוער.
- [x] **2026-11-13 | חיבור 3 קבוצות וואטסאפ חדשות לסקרייפר של LUZ (`cd9d21d`):**
  - `(SGC1) South Goa Community Collective` (`120363429760018768@g.us`) -> אירועים וסדנאות
  - `Parents with Children in South Goa Group` (`120363182876398895@g.us`) -> פעילויות ילדים ומשפחה
  - `House Hunt Canacona 🏘🏘🛖🪴` (`120363040585010698@g.us`) -> דירות והשכרות (`rental`)
  - נבדק מקומית וב-GitHub Actions (Run `43369151934` — SUCCESS).
- [x] **2026-11-13 | תיקון הודעת הלילה (03:00 IST) ומנעול שעות שקטות (`5dfa17b`):**
  - הוטמע מנעול שעות שקטות (`22:00–08:00 IST`) וחלונות זמן ייעודיים בבוקר (`08:00–13:00`) ובערב (`18:00–22:00`) בסקריפטי התזכורות, והוסר טריגר ערב כפול מ-Workflow הבוקר.
- [x] **2026-11-10..12 | אוטומציית תזכורת מתנדבים יומית למרכז הנוער:**
  - בדיקת 3–4 אירועים קרובים ללא מתנדבים ושליחת תזכורת ערב בקבוצת `Youth center parents` עם קישור ישיר לרישום באתר.
- [x] **2026-11-13 | הגדרת כללי סשן אוטומטיים (`GEMINI.md`):**
  - הפעלה אוטומטית של סוכני הצמיחה בכל תחילת סשן ועדכון אוטומטי של `brain/TASKS.md` ו-`brain/memory/MEMORY.md` בכל סיום משימה.
- [x] **2026-11-13 | שדרוג SEO ותשתית אורגנית (`seoAndSchema.ts`, `public/sitemap.xml`, `index.html`):**
  - סנכרון דינמי של `<link rel="canonical">` ו-`og:url` במעבר בין טאבים + סכמת `FAQPage` דו-לשונית.
  - הוספת `?tab=beit_bina`, תגי `hreflang`, ורענון תאריכי `lastmod` ב-`public/sitemap.xml`.
  - חיזוק מילות מפתח בעברית ב-`index.html` ובניית `docs/` בהצלחה (`tsc` + `vite build`).
- [x] **2026-11-13 | פריסה חיה ל-Firebase Hosting (`https://my-luz-dc028.web.app`):**
  - הועלו 10 קבצים מתוך `docs/` ושוחררה גרסת Production חדשה (`Deploy complete`).
- [x] **2026-11-13 | תיקון סנכרון ותצוגת הורים מתנדבים במרכז הנוער (`firestore.rules`, `YouthCenterView.tsx`, `youthCenterEvents.ts`):**
  - הוסרה דריסת `volunteers` מקומית על ידי `eventOverrides` ריקים ב-`YouthCenterView.tsx`.
  - נפתחה הרשאה מאובטחת ב-`firestore.rules` להורים לעדכן `volunteers` באירועי מרכז הנוער ונפרסה ל-Firebase.
  - הוטמעו השיבוצים של Sivan Ben Namer (`12.11`) ו-Smadar Hersckovitz (`19.11`) גם ב-`youthCenterEvents.ts` (ונבדק שהם קיימים ב-Firestore).
- [x] **2026-11-14 | הסרת רשומת בדיקה (`Smadar Hersckovitz`) מאירוע 19.11 (`a7abbac`):**
  - הוסרה מ-Firestore (`yc-2026-11-19-art`) ומ-`youthCenterEvents.ts`, נבנתה מחדש ונפרסה ל-Firebase Hosting ול-GitHub.

---

## משימות פתוחות ומעקב שוטף (Backlog / Active)
- [ ] **פיילוט הפצת Daily Digest ומענה אנושי בקבוצות הקהילה (באישור מנהלי הקבוצות):**
  - פנייה למנהלי קבוצות מרכזיים (SGC1 / הקהילה בדרום גואה) לאישור פרסום יומי של ה-Daily Community Digest Hook מתוך קבוצת `Wado - operations`.
- [ ] **אישור וסינון פריטים ב-`moderation_queue`:** סקירה שוטפת דרך פאנל האדמין (`luzschedu@gmail.com`) של מודעות הדירות (`House Hunt Canacona`), סדנאות הילדים ואירועי הקהילה והעברתם ל-`approved`.
- [ ] **השלמת יעד 50 ספקים מאומתים ב-`businesses` (נמצאים ב-41 מתוך 50!):** נוספו 9 עסקי דגל Tier 1 כולל **Simrose Resort** באגונדה. נותרו 9 ספקים נוספים להשלמת יעד ה-50 (Tier 2/3 מהאקסל של קרוטיקה — Aloha Surf, Zest, Nireas, Karma Cafe, שירותי מוניות/קטנועים).
