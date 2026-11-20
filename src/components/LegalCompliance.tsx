import React, { useState, useEffect } from 'react';
import { ShieldCheck, Cookie, X, FileText, AlertTriangle } from 'lucide-react';
import { Language } from '../types/luz';

const COOKIE_CONSENT_KEY = 'wado_cookie_consent_v1';

interface TermsDisclaimerModalProps {
  lang: Language;
  isOpen: boolean;
  onClose: () => void;
}

export const TermsDisclaimerModal: React.FC<TermsDisclaimerModalProps> = ({
  lang,
  isOpen,
  onClose,
}) => {
  const isHe = lang === 'he';
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      dir={isHe ? 'rtl' : 'ltr'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-paper rounded-3xl border border-rule shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col animate-reveal">
        <div className="px-5 py-4 sm:px-6 border-b border-rule flex items-center justify-between bg-sand-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-canopy-900 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-ink leading-tight">
                {isHe ? 'תקנון שימוש, פרטיות והסרת אחריות — WADO' : 'Terms of Use, Privacy & Liability Disclaimer — WADO'}
              </h2>
              <p className="text-[11px] text-muted">
                {isHe ? 'עדכון אחרון: נובמבר 2026 · wado.world' : 'Last updated: November 2026 · wado.world'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHe ? 'סגירה' : 'Close'}
            className="w-9 h-9 rounded-full flex items-center justify-center text-ink-2 hover:bg-sand-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-ink-2 leading-relaxed">
          <div className="p-4 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 space-y-2">
            <div className="flex items-center gap-2 font-bold text-terracotta-700 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isHe
                  ? 'סעיף מרכזי: הסרת אחריות הפלטפורמה ואחריות בלעדית של ספק השירותים'
                  : 'Key Clause: Platform Liability Waiver & Exclusive Provider Responsibility'}
              </span>
            </div>
            <p className="text-ink font-medium">
              {isHe
                ? 'פלטפורמת WADO ("מה עושים היום" / wado.world) משמשת אך ורק כלוח מידע וחיבור קהילתי בין משתמשים לבין ספקי שירותים, מארגני אירועים, אטרקציות ובעלי נכסים עצמאיים. הפלטפורמה אינה מספקת את השירותים בעצמה ואינה צד להתקשרות.'
                : 'WADO ("What To Do" / wado.world) operates strictly as a community discovery and connection platform linking users with independent service providers, event organizers, attractions, and hosts. WADO is not the service provider and is not a party to any transaction.'}
            </p>
            <p className="text-ink font-semibold">
              {isHe
                ? 'הפלטפורמה אינה אחראית בשום צורה על טיב השירות, בטיחותו, איכותו, רישיונותיו או זמינותו. בכל מקרה של תקלה, נזק, ביטול, פגיעה, אובדן או בעיה מכל סוג שהוא במהלך או בעקבות שירות, אירוע או אטרקציה — ספק השירותים או המארגן העצמאי נושא באחריות הבלעדית והמלאה לכך, ולא פלטפורמת WADO או מפעיליה.'
                : 'The platform bears zero responsibility or liability for the quality, safety, legality, licensing, or execution of any service, attraction, or event. In the event of any fault, injury, cancellation, damage, dispute, or issue of any kind, the independent service provider or organizer is solely and exclusively responsible — never the WADO platform or its operators.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-ink text-sm">
              {isHe ? '1. הזמנות, הרשמות ותשלומים' : '1. Registrations, Bookings & Payments'}
            </h3>
            <p>
              {isHe
                ? 'השארת פרטים, שריון מועד או הרשמה לאירוע דרך האתר מהווים בקשת תיאום המועברת לספק/מארגן הרלוונטי. כל תנאי הביטול, התשלום והשירות נקבעים ישירות מול הספק.'
                : 'Submitting a registration, time-slot request, or RSVP sends your booking details to the respective independent provider or organizer. All pricing, cancellation terms, and delivery conditions are governed directly between you and the provider.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-ink text-sm">
              {isHe ? '2. מדיניות קבצי Cookies ופרטיות' : '2. Cookies & Privacy Policy'}
            </h3>
            <p>
              {isHe
                ? 'האתר עושה שימוש בקבצי Cookies ו-Local Storage לצורך שמירת העדפות השפה שלך, תפקוד תקין של טפסי ההרשמה, ומדידת שימוש אנונימית (Analytics) לשיפור השירות הקהילתי. פרטי ההתקשרות שתזין בטפסי ההזמנה נשמרים אך ורק לצורך תיאום השירות המבוקש.'
                : 'We use essential cookies and browser storage to remember your language preference, ensure booking forms function smoothly, and collect anonymous engagement analytics to improve the community hub. Contact details submitted in booking forms are used solely to coordinate your requested session or event.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-ink text-sm">
              {isHe ? '3. אישור והסכמה' : '3. User Acceptance'}
            </h3>
            <p>
              {isHe
                ? 'סימון תיבת האישור ("קראתי ואני מאשר/ת את התקנון") לפני שליחת טופס הרשמה מהווה הסכמה מלאה ומחייבת לתנאי תקנון זה.'
                : 'Checking the confirmation box before submitting any registration or booking constitutes your full, binding acceptance of these terms and liability waiver.'}
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 sm:px-6 border-t border-rule bg-sand-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="hallmark-btn-primary !py-2.5 !px-6 text-xs sm:text-sm font-bold"
          >
            {isHe ? 'הבנתי, סגירה' : 'Got it, Close'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface CookieConsentBannerProps {
  lang: Language;
  onOpenTerms: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  lang,
  onOpenTerms,
}) => {
  const isHe = lang === 'he';
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  const handleChoice = (choice: 'all' | 'essential') => {
    try {
      localStorage.setItem(
        COOKIE_CONSENT_KEY,
        JSON.stringify({ choice, acceptedAt: new Date().toISOString() })
      );
    } catch {}
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-3 inset-x-3 sm:bottom-5 sm:inset-x-auto sm:end-5 sm:max-w-md z-[60] animate-reveal"
      dir={isHe ? 'rtl' : 'ltr'}
      role="dialog"
      aria-label={isHe ? 'הסכמה לשימוש ב-Cookies' : 'Cookie Consent'}
    >
      <div className="hallmark-plate bg-paper/95 backdrop-blur-md p-4 sm:p-5 shadow-2xl border border-rule-strong space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
            <Cookie className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-xs leading-relaxed text-ink-2">
            <div className="font-bold text-ink text-sm">
              {isHe ? 'אישור קבצי Cookies ופרטיות' : 'Cookie & Privacy Preferences'}
            </div>
            <p>
              {isHe
                ? 'אנו משתמשים ב-Cookies לשמירת העדפות השפה, תפעול יומן ההזמנות ושיפור חוויית הקהילה ב-WADO.'
                : 'We use cookies to remember your language preference, power event bookings, and improve your WADO community experience.'}{' '}
              <button
                type="button"
                onClick={onOpenTerms}
                className="underline font-semibold text-accent hover:text-ink transition-colors"
              >
                {isHe ? 'תקנון ומדיניות פרטיות' : 'Terms & Privacy'}
              </button>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleChoice('essential')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-ink-2 bg-sand-100 hover:bg-sand-200 border border-rule transition-colors min-h-[38px]"
          >
            {isHe ? 'הכרחיים בלבד' : 'Essential Only'}
          </button>
          <button
            type="button"
            onClick={() => handleChoice('all')}
            className="hallmark-btn-primary !py-2 !px-4 text-xs font-bold min-h-[38px]"
          >
            {isHe ? 'אישור הכל' : 'Accept All'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface TermsConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  lang: Language;
  className?: string;
}

export const TermsConsentCheckbox: React.FC<TermsConsentCheckboxProps> = ({
  checked,
  onChange,
  lang,
  className = '',
}) => {
  const isHe = lang === 'he';
  const [showTermsModal, setShowTermsModal] = useState(false);

  return (
    <>
      <div
        className={`rounded-xl border p-3 transition-colors ${
          checked
            ? 'border-canopy-700/40 bg-canopy-900/5'
            : 'border-terracotta-500/40 bg-terracotta-500/5'
        } ${className}`}
        dir={isHe ? 'rtl' : 'ltr'}
      >
        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            required
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-sand-400 text-terracotta-600 focus:ring-terracotta-500 shrink-0 cursor-pointer"
          />
          <span className="text-[11px] sm:text-xs text-ink leading-relaxed">
            {isHe ? (
              <>
                קראתי ואני מאשר/ת את{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowTermsModal(true);
                  }}
                  className="font-bold text-accent underline hover:text-ink inline-flex items-center gap-0.5"
                >
                  <FileText className="w-3 h-3 inline" />
                  <span>תקנון השימוש והסרת האחריות</span>
                </button>
                . ידוע לי כי הפלטפורמה אינה אחראית על טיב השירות, וכי בכל תקלה או בעיה —{' '}
                <strong>ספק השירותים העצמאי אחראי לכך בלבד ולא הפלטפורמה.</strong>
              </>
            ) : (
              <>
                I have read and agree to the{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowTermsModal(true);
                  }}
                  className="font-bold text-accent underline hover:text-ink inline-flex items-center gap-0.5"
                >
                  <FileText className="w-3 h-3 inline" />
                  <span>Terms & Liability Waiver</span>
                </button>
                . I understand the platform is not responsible for service quality, and if any fault or issue occurs,{' '}
                <strong>the service provider is solely responsible — not the platform.</strong>
              </>
            )}
          </span>
        </label>
      </div>

      <TermsDisclaimerModal
        lang={lang}
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />
    </>
  );
};
