import React from 'react';
import {
  CheckCircle2,
  Sparkles,
  MessageSquare,
  Globe,
  Calendar,
  TrendingUp,
  ShieldCheck,
  Zap,
  Crown,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { Language } from '../types/luz';
import {
  PLAN_DEFINITIONS,
  LANDING_PAGE_SETUP_FEE_INR,
  buildBillingWhatsAppUrl,
} from '../utils/billingPlans';

interface PricingViewProps {
  lang: Language;
  onNavigateToProvider?: () => void;
  onOpenBusinessStudio?: () => void;
}

export const PricingView: React.FC<PricingViewProps> = ({
  lang,
  onNavigateToProvider,
  onOpenBusinessStudio,
}) => {
  const isHe = lang === 'he';
  const ArrowIcon = isHe ? ArrowLeft : ArrowRight;

  const plans = [
    PLAN_DEFINITIONS.free,
    PLAN_DEFINITIONS.pro,
    PLAN_DEFINITIONS.venue,
  ];

  return (
    <div className="space-y-8 sm:space-y-10 max-w-5xl mx-auto pb-8" dir={isHe ? 'rtl' : 'ltr'}>
      {/* Hero Header */}
      <section className="hallmark-plate p-6 sm:p-8 lg:p-10 bg-gradient-to-br from-canopy-950 via-canopy-900 to-[#1a3326] text-paper border border-canopy-800 relative overflow-hidden">
        <div className="max-w-3xl space-y-4 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isHe
                ? 'תמחור שקוף לעסקים ומארגנים · בתוקף מ-01.12.2026'
                : 'Transparent Partner Pricing · Effective Dec 1, 2026'}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
            {isHe
              ? 'דף נחיתה עסקי ממיר ב-0% עמלה + עד 5 אירועים חינם בחודש'
              : 'Your Bilingual Goa Business Hub at 0% Commission + 5 Free Events/Mo'}
          </h1>

          <p className="text-sm sm:text-base text-sand-200 leading-relaxed">
            {isHe
              ? 'במקום לשלם אלפי דולרים על בניית אתר או 15%–20% עמלות לאתרי הזמנות, WADO מעמידה לעסק שלך נוכחות דיגיטלית מלאה בעברית ובאנגלית עם יומן תיאום עצמאי ולידים ישירות לוואטסאפ.'
              : 'Skip ₹15,000+ website builds and 15%–20% OTA commissions. WADO gives your business an indexed bilingual landing page, Calendly-style self-booking, and direct WhatsApp leads tagged #WADO-XXXX.'}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            {onOpenBusinessStudio && (
              <button
                type="button"
                onClick={onOpenBusinessStudio}
                className="hallmark-btn-primary !px-6 !py-3 text-sm font-bold inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isHe
                    ? 'התחילו להקים את דף העסק עכשיו'
                    : 'Build Your Business Page Online'}
                </span>
              </button>
            )}
            <a
              href={buildBillingWhatsAppUrl({ lang, intent: 'setup_page' })}
              target="_blank"
              rel="noreferrer"
              className="px-5 py-3 rounded-full bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 text-sm font-bold border border-amber-400/40 transition-all inline-flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4" />
              <span>
                {isHe
                  ? `תיאום תשלום והפעלה (₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()})`
                  : `Activate via WhatsApp (₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()})`}
              </span>
            </a>
            {onNavigateToProvider && (
              <button
                type="button"
                onClick={onNavigateToProvider}
                className="px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-semibold border border-white/20 transition-all inline-flex items-center gap-2"
              >
                <span>{isHe ? 'כניסה ל-Host Studio' : 'Open Host Studio'}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Section 1: ₹1,000 Landing Page Value Breakdown */}
      <section className="hallmark-plate p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-rule pb-5">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-accent">
              {isHe ? 'שלב 1 · הקמה חד-פעמית (מה-1.12.2026)' : 'Step 1 · One-Time Setup (From Dec 1)'}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
              {isHe
                ? `WADO Digital Presence Pack — ₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()} חד-פעמי`
                : `WADO Digital Presence Pack — ₹${LANDING_PAGE_SETUP_FEE_INR.toLocaleString()} One-Time`}
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              {isHe
                ? 'תשלום הקמה חד-פעמי בלבד (שווה ערך לטיפול ספא אחד או שני שיעורי יוגה). *עסקים קיימים שמתחברים עד 30.11.2026 מקבלים סטטוס Founding Partner ללא דמי הקמה!'
                : 'One-time setup fee (paid back after just 1 spa session or 2 drop-in classes). *Existing businesses onboarded before Nov 30 lock in Founding Partner status free of setup fees!'}
            </p>
          </div>
          <div className="shrink-0 px-5 py-3 rounded-2xl bg-sand-100 border border-rule text-center">
            <div className="text-2xl font-display font-bold text-ink">
              ₹{LANDING_PAGE_SETUP_FEE_INR.toLocaleString()}
            </div>
            <div className="text-[11px] font-semibold text-muted">
              {isHe ? 'חד-פעמי · 0% עמלה על הזמנות' : 'One-Time · 0% Booking Commission'}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Globe,
              titleHe: 'דף דו-לשוני מלא (EN + HE) + SEO',
              titleEn: 'Bilingual Page (EN + HE) + Google SEO',
              descHe:
                'כתובת אישית קנונית wado.world/?biz=... המאונדקסת ב-Google ובמנועי AI עם Schema.org, כדי לתפוס גם תיירים וגם את הקהילה הישראלית.',
              descEn:
                'Dedicated canonical URL wado.world/?biz=... indexed on Google & AI search with LocalBusiness Schema.org for both international tourists & Israelis.',
            },
            {
              icon: Calendar,
              titleHe: 'יומן תיאום עצמאי (Calendly)',
              titleEn: 'Built-In Calendly Slot Picker',
              descHe:
                'הלקוח בוחר שירות, יום ושעה פנויה מתוך הדף שלך — בלי פינג-פונג אינסופי של הודעות וואטסאפ.',
              descEn:
                'Guests pick a service, date, and open time slot directly on your page — eliminating endless WhatsApp back-and-forth.',
            },
            {
              icon: TrendingUp,
              titleHe: 'ייחוס לידים שקוף (#WADO-XXXX)',
              titleEn: 'Tracked WhatsApp Leads (#WADO-XXXX)',
              descHe:
                'כל הזמנה ופנייה מגיעה ישירות אליך עם קוד ייחוס ברור, כך שתראה בדיוק כמה לקוחות הגיעו מהפלטפורמה.',
              descEn:
                'Every inquiry arrives with a clear #WADO-XXXX tag so you can measure exact ROI from week one.',
            },
            {
              icon: ShieldCheck,
              titleHe: 'שליטה מלאה דרך Host Studio',
              titleEn: 'Self-Service Host Studio (Gmail)',
              descHe:
                'התחברות פשוטה עם חשבון Google לעדכון שעות פתיחה, מחירים, פוסטרים והעלאת אירועים לבד בכל רגע.',
              descEn:
                'Sign in with Google to update hours, pricing, posters, and publish events anytime.',
            },
            {
              icon: Zap,
              titleHe: 'חיבור ל-Reply Radar הקהילתי',
              titleEn: 'Community Reply Radar Inclusion',
              descHe:
                'כשאנשים שואלים בקבוצות דרום גואה איפה למצוא את השירות שלך, העסק שלך נכנס למאגר ההפניות המומלצות.',
              descEn:
                'When community members ask for recommendations across 6 South Goa groups, your listing enters our referral pool.',
            },
            {
              icon: Crown,
              titleHe: 'חודש ראשון + 5 אירועים חינם כל חודש',
              titleEn: 'Includes 5 Free Events Every Month',
              descHe:
                'כל דף נחיתה כולל גם מנוי Starter חינמי המאפשר להעלות עד 5 אירועים או סדנאות בחודש ללא עלות נוספת.',
              descEn:
                'Every landing page includes the Starter plan with up to 5 free monthly events or workshops.',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={idx} className="p-4 rounded-2xl bg-sand-50 border border-rule space-y-2">
                <div className="w-8 h-8 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-ink">
                  {isHe ? item.titleHe : item.titleEn}
                </h3>
                <p className="text-xs text-ink-2 leading-relaxed">
                  {isHe ? item.descHe : item.descEn}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Monthly & Season Event Packages */}
      <section className="space-y-4">
        <div className="text-center space-y-1.5 max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-accent">
            {isHe ? 'שלב 2 · חבילות אירועים וצמיחה' : 'Step 2 · Monthly & Season Event Plans'}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {isHe
              ? 'התחל בחינם (עד 5 אירועים בחודש), שדרג רק כשאתה צומח'
              : 'Start Free (5 Events/Mo), Upgrade When You Scale'}
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            {isHe
              ? 'תשלום ידני נוח (מזומן בגואה / UPI / העברה) עם הפעלה מיידית מול הצוות — בלי כרטיסי אשראי או התחייבות אוטומטית.'
              : 'Simple manual activation (UPI / Cash in Goa / Transfer) with zero recurring card lock-in. Optional Season Pass available.'}
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5 pt-2">
          {plans.map((plan) => {
            const isPro = plan.id === 'pro';
            const isVenue = plan.id === 'venue';
            const features = isHe ? plan.featuresHe : plan.featuresEn;
            const intent =
              plan.id === 'free'
                ? 'setup_page'
                : plan.id === 'pro'
                  ? 'upgrade_pro'
                  : 'upgrade_venue';

            return (
              <div
                key={plan.id}
                className={`hallmark-plate p-6 flex flex-col justify-between space-y-6 ${
                  isPro
                    ? 'border-2 border-accent shadow-xl relative'
                    : isVenue
                      ? 'bg-canopy-950 text-paper border-canopy-800'
                      : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        isPro
                          ? 'bg-accent/15 text-accent'
                          : isVenue
                            ? 'bg-amber-400/20 text-amber-300'
                            : 'bg-sand-200 text-ink-2'
                      }`}
                    >
                      {isHe ? plan.badgeHe : plan.badgeEn}
                    </span>
                  </div>

                  <div>
                    <h3
                      className={`font-display text-xl font-bold ${
                        isVenue ? 'text-white' : 'text-ink'
                      }`}
                    >
                      {isHe ? plan.labelHe : plan.labelEn}
                    </h3>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span
                        className={`text-3xl font-display font-bold ${
                          isVenue ? 'text-white' : 'text-ink'
                        }`}
                      >
                        {plan.monthlyPriceInr === 0
                          ? '₹0'
                          : `₹${plan.monthlyPriceInr.toLocaleString()}`}
                      </span>
                      <span className={`text-xs ${isVenue ? 'text-sand-300' : 'text-muted'}`}>
                        {isHe ? '/ חודש' : '/ month'}
                      </span>
                    </div>
                    {plan.seasonPriceInr > 0 && (
                      <div
                        className={`text-xs font-semibold mt-1 ${
                          isVenue ? 'text-amber-300' : 'text-accent'
                        }`}
                      >
                        {isHe
                          ? `או ₹${plan.seasonPriceInr.toLocaleString()} לעונה שלמה (נוב׳–מרץ)`
                          : `Or ₹${plan.seasonPriceInr.toLocaleString()} Full Season Pass (Nov–Mar)`}
                      </div>
                    )}
                  </div>

                  <ul className="space-y-2.5 pt-2 border-t border-rule/40">
                    {features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isVenue ? 'text-amber-300' : 'text-accent'
                          }`}
                        />
                        <span className={isVenue ? 'text-sand-100' : 'text-ink-2'}>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={buildBillingWhatsAppUrl({ lang, intent })}
                  target="_blank"
                  rel="noreferrer"
                  className={`w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all ${
                    isPro
                      ? 'hallmark-btn-primary'
                      : isVenue
                        ? 'bg-amber-400 hover:bg-amber-300 text-canopy-950'
                        : 'bg-sand-100 hover:bg-sand-200 text-ink border border-rule'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>
                    {plan.id === 'free'
                      ? isHe
                        ? 'הקמת דף עסק (₹1,000 מה-1.12)'
                        : 'Set Up Page (₹1,000 from Dec 1)'
                      : isHe
                        ? 'בקשת שדרוג והפעלה ידנית'
                        : 'Request Upgrade via WhatsApp'}
                  </span>
                </a>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
