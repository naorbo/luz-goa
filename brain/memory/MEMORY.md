# LUZ Goa — Shared Agent Memory Index (`MEMORY.md`)

> קובץ זה מרכז את הזיכרון הארגוני החי של סוכני **LUZ Goa**. כל סוכן קורא אותו בתחילת הרצה ומעדכן אותו בסיום משימה כשמתקבלות החלטות מוצר, שיווק, תוכן או אבטחה חדשות.

---

## מצב המערכת הנוכחי (Launch State — Production Ready)
- **סטטוס השקה:** **LIVE ב-Production (`prod`)** תחת פרויקט Firebase `my-luz-dc028` (`my-Luz`).
- **כתובת האתר הקנונית:** `https://www.wado.world/` (עם הפניה מ-`https://wado.world/` וגיבוי `https://my-luz-dc028.web.app/`, לעולם לא `github.io`).
- **מיתוג גלובלי:** **WADO** ("What To Do"), מנותק גיאוגרפית להתרחבות עתידית מעבר לדרום גואה.
- **עלות תפעול:** **$0** — כל הסקריפטים והאוטומציות רצים ב-GitHub Actions או מקומית ללא שרתים בתשלום.
- **נעילת סביבות ואדמין:**
  - משתמשים רגילים רואים אך ורק את סביבת `prod` (ללא גישה ל-`test`, ללא כפתור `Switch to TEST`, וללא טאב `Admin & Leads`).
  - כניסת אדמין מתבצעת אך ורק דרך כפתור המנעול הדיסקרטי בפוטר או `?admin=1` באמצעות **Firebase Google Auth** המוגבל קשיחה ב-Frontend וב-Firestore Security Rules לחשבון `luzschedu@gmail.com`.
- **ציון Hallmark Design Audit:** `0 FAIL, 0 REFLEX` (Together AI `sloplint.mjs --genre editorial --scope app`).

---

## כללי וואטסאפ ואוטומציה מחייבים (Strict Guardrails)
1. **איסור שליחת הודעות לקבוצות חיצוניות:** לעולם אין לשלוח הודעות ללא אישור מפורש מהמשתמש לאף קבוצה שאינה `Youth center parents` (`120363430775078450@g.us`).
2. **בידוד מרכז הנוער מהסקרייפר:** קבוצת `Youth center parents` (`120363430775078450@g.us`) חסומה ב-`EXCLUDED_GROUPS` של `scripts/luz-community-scraper.cjs` ואינה נסרקת לאתר הציבורי.
3. **מנעול שעות שקטות (`22:00–08:00 IST`):** כל סקריפט שולח הודעות בודק את השעה בהודו (`Asia/Kolkata`) ועוצר מיד בשעות הלילה או מחוץ לחלון הזמן המיועד.
4. **תור בקרה (`moderation_queue`):** הסקרייפר (`scripts/luz-community-scraper.cjs`) פועל כ-**Read-Only** על 5 קבוצות קהילה (כולל `SGC1`, `Parents with Children`, `House Hunt Canacona`) ושומר פריטים ב-`/envs/prod/moderation_queue` עם `status: "pending"` (ללא פרסום אוטומטי ישיר לאתר) + Webhook ל-CRM ב-`luzschedu@gmail.com`.
5. **בידוד חשבון LUZ:** אוטומציות LUZ משתמשות ב-Session הייעודי `.wa-luz-session` / `LUZ_WA_SESSION_GZ_B64` (טלפון `84899274378`), ללא ערבוב עם PodKids.

---

## יעדי צמיחה וקידום מרכזיים (Growth & Promotion Priorities)
1. **גיוס 50 ספקים ועסקים מאומתים בדרום גואה (`businesses`):**
   - מיקוד ראשוני: פאלולם (Palolem), פטנם (Patnem), אגונדה (Agonda).
   - קטגוריות בעדיפות גבוהה: Wellness & Yoga, Villas & Stays, Local Kitchens & Cafes, Taxis & Scooters, Family & Kids Activities.
2. **לוח אירועים ונדל"ן יומי חי (`events`, `rentals`):**
   - קליטה רציפה מהסקרייפר מ-5 הקבוצות הקהילתיות אל `moderation_queue`, סינון ואישור על ידי **אליאנה (Eliana)** והעברה ל-`prod`.
3. **ויראליות מבוססת `#WADO-XXXX`:**
   - כל ליד שיוצא מ-WADO לוואטסאפ של ספק כולל ייחוס מותג אוטומטי (`via *WADO* #WADO-XXXX`), מה שהופך כל הזמנה של משתמש לערוץ הפצה שמגייס את הספקים עצמם להצטרף.
4. **מתנ"ס הקהילה (Community Youth Center — `tracks`):**
   - ביסוס WADO כבית של המשפחות והקהילה בדרום גואה דרך חוגים שבועיים, מפגשי הורים-ילדים, ותזכורות בוקר/ערב להורים מתנדבים.

---

- **2026-11-20:** ויסות תדירות התראות הוואטסאפ ב-`Wado | Discovry & Moderation Queue` (`scripts/luz-community-daemon.cjs`): הטמעת מנגנון Batch Digest מרוכז לפריטי היצע וספקים חדשים. במקום שליחת עשרות התראות בודדות ביום, הפריטים מאוגדים ונשלחים במרוכז (עד 4 פריטים באצווה, מקסימום המתנה של שעתיים, ובשעות קבועות `08:30`, `11:30`, `15:30`, `19:30 IST`), בכפוף לשער איכות הדורש פרטי קשר/מחיר/מיקום ספציפי. סנכרון הנתונים המלא של 100% מההודעות והספקים לגיליון Google Sheets (`Community_Messages`) נשמר בזמן אמת ללא שום עיכוב או פגיעה.
- **2026-11-17:** ארכיטקטורת ניתוב תלת-ערוצית ב-Daemon (`luz-community-daemon.cjs`): הפרדת התראות התפעול והצמיחה ל-3 קבוצות ייעודיות — `Wado | Booking & Signups` (`120363433275918881@g.us`) להזמנות והרשמות, `Wado | Reply radar` (`120363412273000041@g.us`) לאיתור שאלות קהילה בזמן אמת והנפקת טיוטת תגובה עם לינק ל-`wado.world`, ו-`Wado | Discovry & Moderation Queue` (`120363431950289014@g.us`) לסינון היצע וספקים חדשים לפי צ'קליסט 7 הנקודות. כל הקבוצות הפנימיות מוחרגות מ-Scraping וכפופות למנעול שעות שקטות (`22:00–08:00 IST`).
- **2026-11-24:** השקת מודל ה-Billing והתמחור של WADO (בתוקף מ-**01.12.2026**): דמי הקמת דף נחיתה דו-לשוני **₹1,000 חד-פעמי** (0% עמלה), ומסלולי אירועים: **Starter (Freemium)** עד **5 אירועים בחודש בחינם**, **Partner Pro** ב-₹999/חודש (או ₹3,500 לעונה, עד 20 אירועים), ו-**Flagship Venue** ב-₹2,499/חודש (או ₹8,500 לעונה, ללא הגבלה). בשלב זה הגבייה מתבצעת ידנית והשיוך למסלול מנוהל דרך `AdminView` + מעקב מכסה אוטומטי ב-`EventsManagerView`. דף הסבר מלא חי ב-`https://www.wado.world/?tab=pricing`.
- **2026-11-16:** נעילת שליחת הודעות וואטסאפ אוטומטיות לספקים טרם Onboarding: כל עוד ספק לא עבר Onboarding רשמי, בוט הוואטסאפ לעולם אינו שולח הודעות אוטומטיות למספר הספק אלא מדווח אך ורק לקבוצת הניהול `Wado - operations` (`120363433315035290@g.us`) ומתעד בלשונית `Whatsapp Messages`. אם לספק אין וואטסאפ רשמי, מצוין זאת מפורשות בהודעה לקבוצת הניהול. כל קודי ההפניה מונפקים עם הקידומת `#WADO-XXXX`, ומספר הדוגמה `+972-52-478-0033` הוסר כליל מהמערכת.
- **2026-11-16:** שיוך בעלי עסקים עם Google Sign-In (`ownerEmail` + `firestore.rules`) ובידוד הרשאות קשיח לכל עסק לערוך אך ורק את האירועים שלו, לצד דשבורד אנליטיקת ספקים בזמן אמת ב-`AdminView`.
- **2026-11-16:** הפרדת הרשאות מבוססת תפקידים (Role-Based Access): הפרדה בין `Super Admin` (`luzschedu@gmail.com`) בעל גישה מלאה לכלל המערכת, סביבת ה-TEST, ניהול לידים ואירועים גלובלי, לבין `Youth Center Admin` (`Oshrimiller@gmail.com`, `noy.lampelz@gmail.com`) המורשים להוסיף, לערוך, למחוק ולצפות ברשימות נרשמים אך ורק במרכז הנוער (`tab=youth_center` ו-`isYouthCenter == true`), ללא גישה לטאבים הגלובליים או לסביבת ה-TEST.
- **2026-11-13:** שדרוג ה-Daemon לענן (`Dockerfile` + `render.yaml`) עם שרת HTTP מובנה (`/health`, `/summary`) ותמיכה בטעינת סשן מתוך משתנה סביבה (`LUZ_WA_SESSION_GZ_B64`), לפריסה רציפה 24/7 ללא עלות ($0) שפועלת גם כשהמחשב סגור.
- **2026-11-13:** הקמת והפעלת Community Ingestion Daemon (`luz-community-daemon.cjs`) 24/7 להאזנה מקבילה ל-6 קבוצות קהילה בדרום גואה עם אכסון מקומי ב-SQLite ו-JSONL יומי, לצד סקריפט סיכום יומי מובנה (`luz-community-summary.cjs`) בחתכי קטגוריות וקבוצות.
- **2026-11-13:** חיבור 3 קבוצות חדשות לסקרייפר הרב-קבוצתי (`SGC1`, `Parents with Children`, `House Hunt Canacona`) עם מנתחי `rental` / `kids_activity` / `event` והשארת תור ה-`moderation_queue` במצב `pending` (ללא פרסום אוטומטי).
- **2026-11-13:** הטמעת מנעול שעות שקטות (`22:00–08:00 IST`) וחלונות בוקר/ערב בעקבות עיכוב Cron של GitHub Actions, והגדרת `GEMINI.md` להפעלת סוכני הצמיחה בכל תחילת סשן ועדכון אוטומטי של `brain/TASKS.md` + `MEMORY.md` בכל סיום משימה.
- **2026-11-10..12:** הקמת מנגנון תזכורות הערב להורים מתנדבים ב-`Youth center parents` על בסיס Session ייעודי של LUZ (`$0` ב-GitHub Actions).
- **2026-11-02:** השקת Production מלאה, הסתרת סביבת ה-`TEST` ודף האדמין מהציבור הרחב, הטמעת Together AI Hallmark (`0 FAIL, 0 REFLEX`), והקמת צוות 7 הסוכנים של LUZ Goa (`maestro`, `maayan`, `yuval`, `eliana`, `ofek`, `peleg`, `almog`).
